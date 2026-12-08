"""Admin accounts: password hashing, login sessions, invites, and the FastAPI
dependencies that protect admin routes.

Tokens are random strings handed to the browser once; the database only keeps
their SHA-256 hash, so a database leak doesn't hand out working logins.
"""

import base64
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from fastapi import Depends, Header, HTTPException

from .config import settings
from .db import connect

MIN_PASSWORD_LENGTH = 10
ROLES = ("admin", "editor", "reviewer")
_SCRYPT = {"n": 2**14, "r": 8, "p": 1}

# Simple per-email throttle so passwords can't be guessed quickly. In memory,
# which is enough for a single server process.
_MAX_FAILURES = 8
_WINDOW_SECONDS = 15 * 60
_failures: dict[str, deque[float]] = defaultdict(deque)


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, dklen=32, **_SCRYPT)
    return f"scrypt${_SCRYPT['n']}${_SCRYPT['r']}${_SCRYPT['p']}${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        return False
    try:
        scheme, n, r, p, salt, digest = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(digest)
        actual = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=len(expected))
    except ValueError:
        return False
    return hmac.compare_digest(actual, expected)


# Verified against when the email doesn't exist, so a wrong email takes as
# long as a wrong password and doesn't reveal which accounts exist.
_DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def check_password_rules(password: str) -> None:
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters")


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


USER_COLUMNS = "id, email, name, role, status, review_languages, created_at, last_login_at"


def user_out(row: dict) -> dict:
    return {
        "id": row["id"],
        "email": row["email"],
        "name": row["name"],
        "role": row["role"],
        "status": row["status"],
        "review_languages": list(row["review_languages"] or []),
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None,
        "last_login_at": row["last_login_at"].isoformat() if row.get("last_login_at") else None,
    }


def _new_session(conn, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
        (_hash_token(token), user_id, _now() + timedelta(days=settings.session_days)),
    )
    conn.execute("UPDATE users SET last_login_at = now() WHERE id = %s", (user_id,))
    return token


class LoginThrottled(Exception):
    pass


def login(email: str, password: str) -> tuple[str, dict] | None:
    key = email.strip().lower()
    attempts = _failures[key]
    while attempts and attempts[0] < time.monotonic() - _WINDOW_SECONDS:
        attempts.popleft()
    if len(attempts) >= _MAX_FAILURES:
        raise LoginThrottled("Too many failed attempts. Try again in a few minutes.")

    with connect() as conn:
        row = conn.execute(f"SELECT {USER_COLUMNS}, password_hash FROM users WHERE lower(email) = %s", (key,)).fetchone()
        ok = verify_password(password, row["password_hash"] if row else _DUMMY_HASH) and row is not None
        if not ok or row["status"] != "active":
            attempts.append(time.monotonic())
            return None
        attempts.clear()
        token = _new_session(conn, row["id"])
        conn.execute("DELETE FROM sessions WHERE expires_at < now()")
    return token, user_out(row)


def logout(token: str) -> None:
    with connect() as conn:
        conn.execute("DELETE FROM sessions WHERE token_hash = %s", (_hash_token(token),))


def user_for_token(token: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            f"""SELECT {", ".join("u." + c.strip() for c in USER_COLUMNS.split(","))}
                FROM sessions s JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = %s AND s.expires_at > now() AND u.status = 'active'""",
            (_hash_token(token),),
        ).fetchone()
    return user_out(row) if row else None


def create_invite(conn, user_id: int, created_by: int | None) -> str:
    """Replaces any earlier invite for the user and returns the new token."""
    token = secrets.token_urlsafe(32)
    conn.execute("DELETE FROM invites WHERE user_id = %s", (user_id,))
    conn.execute(
        "INSERT INTO invites (token_hash, user_id, created_by, expires_at) VALUES (%s, %s, %s, %s)",
        (_hash_token(token), user_id, created_by, _now() + timedelta(days=settings.invite_days)),
    )
    return token


def invite_details(token: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            """SELECT u.name, u.email FROM invites i JOIN users u ON u.id = i.user_id
               WHERE i.token_hash = %s AND i.expires_at > now() AND u.status = 'invited'""",
            (_hash_token(token),),
        ).fetchone()
    return dict(row) if row else None


def accept_invite(token: str, password: str) -> tuple[str, dict] | None:
    check_password_rules(password)
    with connect() as conn:
        row = conn.execute(
            """SELECT i.user_id FROM invites i JOIN users u ON u.id = i.user_id
               WHERE i.token_hash = %s AND i.expires_at > now() AND u.status = 'invited'""",
            (_hash_token(token),),
        ).fetchone()
        if not row:
            return None
        user = conn.execute(
            f"UPDATE users SET password_hash = %s, status = 'active' WHERE id = %s RETURNING {USER_COLUMNS}",
            (hash_password(password), row["user_id"]),
        ).fetchone()
        conn.execute("DELETE FROM invites WHERE user_id = %s", (row["user_id"],))
        session = _new_session(conn, row["user_id"])
    return session, user_out(user)


# --- FastAPI dependencies ----------------------------------------------------


def bearer_token(authorization: str = Header(default="")) -> str:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Sign in required")
    return token


def current_user(token: str = Depends(bearer_token)) -> dict:
    user = user_for_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Your session has expired. Sign in again.")
    return user


def require_roles(*roles: str):
    def check(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(status_code=403, detail="You don't have permission to do this")
        return user

    return check
