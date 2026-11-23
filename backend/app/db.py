import psycopg

from .config import settings


def check_database() -> dict:
    """Connect to Postgres and report the server and pgvector versions."""
    with psycopg.connect(settings.database_url, connect_timeout=3) as conn:
        server_version = conn.execute("SHOW server_version").fetchone()[0]
        row = conn.execute(
            "SELECT extversion FROM pg_extension WHERE extname = 'vector'"
        ).fetchone()
    return {
        "postgres": server_version,
        "pgvector": row[0] if row else None,
    }
