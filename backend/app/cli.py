"""Command line tools. Run from backend/:

    python -m app.cli migrate
    python -m app.cli create-admin --email you@example.org --name "Your Name"
    python -m app.cli ingest ..\\data\\raw\\doc.pdf [--meta doc.meta.json]
    python -m app.cli search "What is the minimum capital for a bank?"

create-admin asks for the password (or reads ADMIN_PASSWORD), so no password
is ever written in code or in shell history.
"""

import argparse
import getpass
import logging
import os
import shutil
import sys
import tempfile
from pathlib import Path

from . import auth, documents
from .db import connect, migrate
from .ingestion.models import DocumentMetadata


def _migrate(_: argparse.Namespace) -> int:
    applied = migrate()
    print("Applied: " + ", ".join(applied) if applied else "Database is up to date.")
    return 0


def _create_admin(args: argparse.Namespace) -> int:
    migrate()
    password = os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Password for the new admin: ")
    if not os.environ.get("ADMIN_PASSWORD") and getpass.getpass("Repeat the password: ") != password:
        print("Passwords don't match.", file=sys.stderr)
        return 1
    try:
        auth.check_password_rules(password)
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 1

    with connect() as conn:
        if conn.execute("SELECT 1 FROM users WHERE lower(email) = lower(%s)", (args.email,)).fetchone():
            print(f"{args.email} already exists.", file=sys.stderr)
            return 1
        conn.execute(
            "INSERT INTO users (email, name, password_hash, role, status) VALUES (%s, %s, %s, 'admin', 'active')",
            (args.email.strip(), args.name.strip(), auth.hash_password(password)),
        )
    print(f"Admin {args.email} created. Sign in from the site's Admin page.")
    return 0


def _ingest(args: argparse.Namespace) -> int:
    pdf = Path(args.pdf)
    meta_path = Path(args.meta) if args.meta else pdf.with_suffix(".meta.json")
    if not meta_path.exists():
        print(f"Metadata file not found: {meta_path}", file=sys.stderr)
        print("See docs/examples/document.meta.example.json for the format.", file=sys.stderr)
        return 1
    meta = DocumentMetadata.model_validate_json(meta_path.read_text(encoding="utf-8"))

    migrate()
    with connect() as conn:
        admin = conn.execute("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1").fetchone()
    created = documents.create_document(meta, pdf.name, None, admin["id"] if admin else None)

    # process_document deletes the file it is given, so hand it a copy.
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    shutil.copyfile(pdf, tmp_path)
    documents.process_document(created["db_id"], tmp_path, meta)

    doc = next((d for d in documents.list_documents(admin=True) if d["id"] == created["id"]), None)
    if not doc or doc["status"] != "ready":
        print(f"Failed: {doc['failure_reason'] if doc else 'unknown error'}", file=sys.stderr)
        return 1
    print(f"Ingested '{doc['title']}' as {doc['id']}: chunks {doc['chunks']}")
    return 0


def _search(args: argparse.Namespace) -> int:
    hits = documents.search(args.question, top_k=args.top_k)
    if not hits:
        print("No processed documents yet. Upload one from the Admin page or run 'ingest'.")
        return 1
    for rank, hit in enumerate(hits, 1):
        print(
            f"\n#{rank}  score {hit['score']}  |  {hit['document']} ({hit['institution']}, "
            f"{hit['legal_status']})  |  pages {hit['pages']}  |  {hit['language']}"
        )
        print(hit["text"][:400] + ("..." if len(hit["text"]) > 400 else ""))
    return 0


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    # Windows terminals default to a legacy code page; French accents need UTF-8.
    sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("migrate", help="Create or update the database tables").set_defaults(func=_migrate)

    p_admin = sub.add_parser("create-admin", help="Create an admin account (asks for the password)")
    p_admin.add_argument("--email", required=True)
    p_admin.add_argument("--name", required=True)
    p_admin.set_defaults(func=_create_admin)

    p_ingest = sub.add_parser("ingest", help="Process a PDF into the database")
    p_ingest.add_argument("pdf")
    p_ingest.add_argument("--meta", help="Metadata JSON (default: <pdf name>.meta.json)")
    p_ingest.set_defaults(func=_ingest)

    p_search = sub.add_parser("search", help="Search processed documents")
    p_search.add_argument("question")
    p_search.add_argument("--top-k", type=int, default=5)
    p_search.set_defaults(func=_search)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
