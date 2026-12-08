"""End-to-end tests against a real Postgres with pgvector.

Skipped unless TEST_DATABASE_URL is set. Point it at a separate database or
Neon branch, not production: the tests create and then delete their own
rows, all tagged with a random suffix.
"""

import os
import uuid

import pytest
from fastapi.testclient import TestClient

from app import auth
from app.config import settings
from app.db import connect, migrate
from app.ingestion import embeddings

TEST_DB = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not TEST_DB, reason="set TEST_DATABASE_URL to run database tests")

TAG = uuid.uuid4().hex[:8]
PASSWORD = "integration-test-pw"


def fake_vector(texts):
    return [[1.0] + [0.0] * (settings.embedding_dim - 1) for _ in texts]


@pytest.fixture(scope="module")
def db():
    original = settings.database_url
    settings.database_url = TEST_DB
    migrate()
    yield
    with connect() as conn:
        conn.execute("DELETE FROM documents WHERE slug LIKE %s", (f"%{TAG}%",))
        conn.execute("DELETE FROM users WHERE email LIKE %s", (f"%{TAG}%",))
        conn.execute("DELETE FROM feedback WHERE question LIKE %s", (f"%{TAG}%",))
    settings.database_url = original


@pytest.fixture
def client(db, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(embeddings, "embed_passages", fake_vector)
    monkeypatch.setattr(embeddings, "embed_query", lambda q: fake_vector([q])[0])
    from app.main import app

    with TestClient(app) as c:
        yield c


def make_admin(email: str) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO users (email, name, password_hash, role, status) VALUES (%s, 'Test Admin', %s, 'admin', 'active')",
            (email, auth.hash_password(PASSWORD)),
        )


def sign_in(client, email: str, password: str = PASSWORD) -> dict:
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_login_invite_and_team_rules(client):
    admin_email = f"admin-{TAG}@example.org"
    make_admin(admin_email)

    assert client.post("/api/auth/login", json={"email": admin_email, "password": "wrong password"}).status_code == 401
    headers = sign_in(client, admin_email)
    me = client.get("/api/auth/me", headers=headers).json()
    assert me["email"] == admin_email and me["role"] == "admin"

    # Invite an editor and accept the invite.
    r = client.post(
        "/api/admin/users",
        headers=headers,
        json={"name": "Test Editor", "email": f"editor-{TAG}@example.org", "role": "editor", "review_languages": ["rw"]},
    )
    assert r.status_code == 201, r.text
    editor_id, token = r.json()["user"]["id"], r.json()["invite_token"]
    assert client.get(f"/api/auth/invite/{token}").json()["name"] == "Test Editor"
    assert client.post("/api/auth/accept-invite", json={"token": token, "password": "short"}).status_code == 422
    accepted = client.post("/api/auth/accept-invite", json={"token": token, "password": "editor-password-1"})
    assert accepted.status_code == 200
    editor_headers = {"Authorization": f"Bearer {accepted.json()['token']}"}
    # The invite only works once.
    assert client.post("/api/auth/accept-invite", json={"token": token, "password": "editor-password-1"}).status_code == 404

    # Editors can't manage the team; admins can't demote themselves.
    assert client.get("/api/admin/users", headers=editor_headers).status_code == 403
    assert client.patch(f"/api/admin/users/{me['id']}", headers=headers, json={"role": "editor"}).status_code == 409

    # Deactivating ends the editor's session.
    assert client.patch(f"/api/admin/users/{editor_id}", headers=headers, json={"status": "deactivated"}).status_code == 200
    assert client.get("/api/auth/me", headers=editor_headers).status_code == 401

    client.post("/api/auth/logout", headers=headers)
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_upload_process_search_and_delete(client, trilingual_pdf):
    admin_email = f"uploader-{TAG}@example.org"
    make_admin(admin_email)
    headers = sign_in(client, admin_email)

    r = client.post(
        "/api/admin/documents",
        headers=headers,
        files={"file": ("gazette.pdf", trilingual_pdf.read_bytes(), "application/pdf")},
        data={
            "title": f"Integration regulation {TAG}",
            "institution": "BNR",
            "legal_status": "regulation",
            "publication_date": "2024-03-01",
            "original_languages": ["rw", "en", "fr"],
            "source_url": "https://www.bnr.rw/",
        },
    )
    assert r.status_code == 202, r.text
    slug = r.json()["id"]

    # TestClient runs background tasks before returning, so processing is done.
    doc = next(d for d in client.get("/api/admin/documents", headers=headers).json() if d["id"] == slug)
    assert doc["status"] == "ready", doc["failure_reason"]
    assert doc["page_count"] == 2
    assert doc["chunks"]["en"] >= 1 and doc["chunks"]["rw"] >= 1

    public = client.get(f"/api/documents/{slug}").json()
    assert public["original_languages"] == ["rw", "en", "fr"]
    assert "status" not in public  # admin-only fields stay private

    hits = client.post("/api/search", json={"question": "minimum capital", "top_k": 20}).json()["results"]
    assert any(h["doc_id"] == slug for h in hits)

    assert client.delete(f"/api/admin/documents/{slug}", headers=headers).status_code == 204
    assert client.get(f"/api/documents/{slug}").status_code == 404


def test_feedback_is_stored(client):
    r = client.post(
        "/api/feedback",
        json={"kind": "report", "reason": "outdated", "question": f"q {TAG}", "answer_text": "a", "language": "rw"},
    )
    assert r.status_code == 204
    with connect() as conn:
        row = conn.execute("SELECT kind, reason FROM feedback WHERE question = %s", (f"q {TAG}",)).fetchone()
    assert row == {"kind": "report", "reason": "outdated"}
