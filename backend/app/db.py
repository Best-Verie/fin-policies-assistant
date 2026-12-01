"""Postgres access: connections, migrations and a health check."""

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from .config import settings

log = logging.getLogger(__name__)
MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


class DatabaseNotConfigured(Exception):
    pass


@contextmanager
def connect() -> Iterator[psycopg.Connection]:
    """One connection per request. Commits on success, rolls back on error."""
    if not settings.database_url:
        raise DatabaseNotConfigured("DATABASE_URL is not set")
    with psycopg.connect(settings.database_url, row_factory=dict_row, connect_timeout=10) as conn:
        yield conn


def vector_literal(values: list[float]) -> str:
    """pgvector's text form, so no extra driver package is needed."""
    return "[" + ",".join(f"{v:.7f}" for v in values) + "]"


def migrate() -> list[str]:
    """Apply any migrations/NNN_*.sql files that haven't run yet."""
    applied: list[str] = []
    with connect() as conn:
        conn.execute("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())")
        done = {r["name"] for r in conn.execute("SELECT name FROM schema_migrations")}
        for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if path.name in done:
                continue
            log.info("Applying migration %s", path.name)
            conn.execute(path.read_text(encoding="utf-8"))
            conn.execute("INSERT INTO schema_migrations (name) VALUES (%s)", (path.name,))
            applied.append(path.name)
    return applied


def check_database() -> dict:
    """Connect to Postgres and report the server and pgvector versions."""
    with connect() as conn:
        server_version = conn.execute("SHOW server_version").fetchone()["server_version"]
        row = conn.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()
    return {"postgres": server_version, "pgvector": row["extversion"] if row else None}
