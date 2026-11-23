from fastapi.testclient import TestClient

from app import llm
from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_claude_ping_without_key_returns_503(monkeypatch):
    monkeypatch.setattr(llm.settings, "anthropic_api_key", "")
    monkeypatch.setattr(llm, "_client", None)
    response = client.post("/api/claude/ping", json={"message": "Hello"})
    assert response.status_code == 503
    assert "ANTHROPIC_API_KEY" in response.json()["detail"]


def test_claude_ping_rejects_empty_message():
    response = client.post("/api/claude/ping", json={"message": ""})
    assert response.status_code == 422
