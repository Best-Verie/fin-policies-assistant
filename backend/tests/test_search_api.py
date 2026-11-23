from fastapi.testclient import TestClient

from app.ingestion import pipeline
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

    monkeypatch.setattr(pipeline, "search", fake_search)
    response = client.post("/api/search", json={"question": "minimum capital", "top_k": 3})

    assert response.status_code == 200
    assert response.json()["results"] == [FAKE_HIT]
    assert calls == {"question": "minimum capital", "top_k": 3}


def test_search_validates_input():
    assert client.post("/api/search", json={"question": ""}).status_code == 422
    assert client.post("/api/search", json={"question": "x", "top_k": 50}).status_code == 422


def test_documents_lists_ingested_files(monkeypatch, tmp_path, trilingual_pdf):
    from app.ingestion.models import DocumentMetadata, LegalStatus

    meta = DocumentMetadata(title="Test regulation", institution="BNR", legal_status=LegalStatus.REGULATION)
    pipeline.save_result(pipeline.ingest_pdf(trilingual_pdf, meta, embed=False), out_dir=tmp_path)
    monkeypatch.setattr(pipeline, "PROCESSED_DIR", tmp_path)

    docs = client.get("/api/documents").json()

    assert len(docs) == 1
    assert docs[0]["title"] == "Test regulation"
    assert docs[0]["searchable"] is False  # ingested with --no-embed
