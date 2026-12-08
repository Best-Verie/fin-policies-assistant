"""Team management for admins: invite, change role or status, remove.

Two rules protect against locking everyone out: admins can't change or remove
their own account here, and the last active admin can't be demoted,
deactivated or removed.
"""

from .auth import ROLES, USER_COLUMNS, create_invite, user_out
from .db import connect

REVIEW_LANGUAGES = ("rw", "fr", "en")


class TeamRuleError(ValueError):
    pass


def list_users() -> list[dict]:
    with connect() as conn:
        rows = conn.execute(f"SELECT {USER_COLUMNS} FROM users ORDER BY created_at").fetchall()
    return [user_out(r) for r in rows]


def _check_languages(langs: list[str]) -> list[str]:
    bad = [lang for lang in langs if lang not in REVIEW_LANGUAGES]
    if bad:
        raise TeamRuleError(f"Unknown review language: {', '.join(bad)}")
    return list(dict.fromkeys(langs))


def invite_user(name: str, email: str, role: str, review_languages: list[str], invited_by: int) -> tuple[dict, str]:
    if role not in ROLES:
        raise TeamRuleError(f"Unknown role: {role}")
    langs = _check_languages(review_languages)
    with connect() as conn:
        if conn.execute("SELECT 1 FROM users WHERE lower(email) = lower(%s)", (email,)).fetchone():
            raise TeamRuleError("That email is already on the team")
        row = conn.execute(
            f"""INSERT INTO users (email, name, role, status, review_languages)
                VALUES (%s, %s, %s, 'invited', %s) RETURNING {USER_COLUMNS}""",
            (email.strip(), name.strip(), role, langs),
        ).fetchone()
        token = create_invite(conn, row["id"], invited_by)
    return user_out(row), token


def resend_invite(user_id: int, invited_by: int) -> str:
    with connect() as conn:
        row = conn.execute("SELECT status FROM users WHERE id = %s", (user_id,)).fetchone()
        if not row:
            raise LookupError("No such user")
        if row["status"] != "invited":
            raise TeamRuleError("This person has already accepted their invite")
        return create_invite(conn, user_id, invited_by)


def _other_active_admins(conn, user_id: int) -> int:
    return conn.execute(
        "SELECT count(*) AS n FROM users WHERE role = 'admin' AND status = 'active' AND id <> %s", (user_id,)
    ).fetchone()["n"]


def update_user(user_id: int, acting_user_id: int, role: str | None = None, status: str | None = None) -> dict:
    if user_id == acting_user_id:
        raise TeamRuleError("You can't change your own role or status")
    if role is not None and role not in ROLES:
        raise TeamRuleError(f"Unknown role: {role}")
    if status is not None and status not in ("active", "deactivated"):
        raise TeamRuleError("Status can only be set to active or deactivated")

    with connect() as conn:
        row = conn.execute(f"SELECT {USER_COLUMNS}, password_hash FROM users WHERE id = %s", (user_id,)).fetchone()
        if not row:
            raise LookupError("No such user")
        if status == "active" and not row["password_hash"]:
            raise TeamRuleError("This person hasn't accepted their invite yet")
        losing_admin = row["role"] == "admin" and row["status"] == "active" and (
            (role is not None and role != "admin") or status == "deactivated"
        )
        if losing_admin and _other_active_admins(conn, user_id) == 0:
            raise TeamRuleError("Keep at least one active admin")

        updated = conn.execute(
            f"""UPDATE users SET role = coalesce(%s, role), status = coalesce(%s, status)
                WHERE id = %s RETURNING {USER_COLUMNS}""",
            (role, status, user_id),
        ).fetchone()
        if status == "deactivated":
            conn.execute("DELETE FROM sessions WHERE user_id = %s", (user_id,))
    return user_out(updated)


def remove_user(user_id: int, acting_user_id: int) -> None:
    if user_id == acting_user_id:
        raise TeamRuleError("You can't remove your own account")
    with connect() as conn:
        row = conn.execute("SELECT role, status FROM users WHERE id = %s", (user_id,)).fetchone()
        if not row:
            raise LookupError("No such user")
        if row["role"] == "admin" and row["status"] == "active" and _other_active_admins(conn, user_id) == 0:
            raise TeamRuleError("Keep at least one active admin")
        conn.execute("DELETE FROM users WHERE id = %s", (user_id,))


def save_feedback(kind: str, reason: str | None, question: str, answer_text: str, language: str) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO feedback (kind, reason, question, answer_text, language) VALUES (%s, %s, %s, %s, %s)",
            (kind, reason, question, answer_text, language),
        )
