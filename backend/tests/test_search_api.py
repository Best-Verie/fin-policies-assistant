from fastapi.testclient import TestClient

from app import documents
from app.config import settings
from app.main import app

client = TestClient(app)

FAKE_HIT = {
    "score": 0.87,
    "document": "Test regulation",
    "institution": "BNR",
    "legal_status": "regulation",
    "pages": "1-1",
    "language": "en",
    "text": "A bank shall hold minimum paid-up capital...",
}


def test_search_returns_hits(monkeypatch):
    calls = {}

    def fake_search(question, top_k):
        calls.update(question=question, top_k=top_k)
        return [FAKE_HIT]

    monkeypatch.setattr(documents, "search", fake_search)
    response = client.post("/api/search", json={"question": "minimum capital", "top_k": 3})

    assert response.status_code == 200
    assert response.json()["results"] == [FAKE_HIT]
    assert calls == {"question": "minimum capital", "top_k": 3}


def test_search_validates_input():
    assert client.post("/api/search", json={"question": ""}).status_code == 422
    assert client.post("/api/search", json={"question": "x", "top_k": 50}).status_code == 422


def test_documents_need_a_database(monkeypatch):
    monkeypatch.setattr(settings, "database_url", "")
    response = client.get("/api/documents")
    assert response.status_code == 503
    assert "DATABASE_URL" in response.json()["detail"]


def test_unknown_document_is_404(monkeypatch):
    monkeypatch.setattr(documents, "get_document", lambda slug: None)
    assert client.get("/api/documents/nope").status_code == 404


def test_admin_routes_need_a_login():
    assert client.get("/api/admin/documents").status_code == 401
    assert client.get("/api/admin/users").status_code == 401
    assert client.get("/api/admin/users", headers={"Authorization": "Basic abc"}).status_code == 401


def test_slugify():
    assert documents.slugify("Règlement n° 12/2023 sur les banques") == "reglement-n-12-2023-sur-les-banques"
    assert documents.slugify("!!!") == "document"
