from fastapi.testclient import TestClient

from app import answer, documents, gemini
from app.config import settings
from app.main import app

client = TestClient(app)


def hit(doc: str, *, status: str = "regulation", current: bool = True, text: str = "Some rule.") -> dict:
    return {
        "score": 0.9,
        "document": doc,
        "institution": "BNR",
        "legal_status": status,
        "pages": "4-5",
        "language": "en",
        "text": text,
        "doc_id": doc.lower().replace(" ", "-"),
        "publication_date": "2023-01-15",
        "effective_date": None,
        "is_current": current,
        "source_url": "https://www.bnr.rw",
    }


HITS = [
    hit("Capital regulation"),
    hit("Licensing note"),
    hit("Draft payments policy", status="proposal"),
    hit("Old filing guide", current=False),
]


def use_hits(monkeypatch, hits):
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(documents, "search", lambda question, top_k: hits)


def fake_gemini(monkeypatch, reply):
    calls = []

    def fake(system, prompt, schema):
        calls.append({"system": system, "prompt": prompt})
        if isinstance(reply, Exception):
            raise reply
        return schema(**reply)

    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(gemini, "generate_json", fake)
    return calls


def test_without_key_returns_503(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "")
    response = client.post("/api/ask", json={"question": "minimum capital"})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_busy_writer_falls_back_to_best_passages(monkeypatch):
    use_hits(monkeypatch, HITS)
    fake_gemini(monkeypatch, gemini.GeminiError("every model is busy"))

    body = client.post("/api/ask", json={"question": "minimum capital", "language": "fr"}).json()

    assert body["status"] == "answered"
    assert body["mode"] == "passages"
    assert body["language"] == "fr"
    assert [c["id"] for c in body["citations"]] == [1, 2, 3]
    assert "[1] [2] [3]" in body["text"]
    # The third passage is a proposal, so the warning still applies.
    assert body["warnings"] == ["relies_on_proposal"]


def test_no_hits_means_insufficient_evidence(monkeypatch):
    use_hits(monkeypatch, [])
    body = client.post("/api/ask", json={"question": "anything"}).json()
    assert body["status"] == "insufficient_evidence"
    assert body["citations"] == []


def test_generated_answer_keeps_only_cited_passages_renumbered(monkeypatch):
    use_hits(monkeypatch, HITS)
    calls = fake_gemini(
        monkeypatch,
        {"answerable": True, "answer": "Banks need capital [2]. A draft would change fees [3] [9].", "sources_disagree": False},
    )

    body = client.post("/api/ask", json={"question": "capital", "language": "rw"}).json()

    assert body["mode"] == "generated"
    # [2] -> [1], [3] -> [2], and [9] points at nothing so it is dropped.
    assert body["text"] == "Banks need capital [1]. A draft would change fees [2]."
    assert [c["document_title"] for c in body["citations"]] == ["Licensing note", "Draft payments policy"]
    assert body["citations"][0]["pages"] == "4-5"
    assert body["warnings"] == ["relies_on_proposal"]
    assert "Kinyarwanda" in calls[0]["system"]
    assert "[3] Draft payments policy" in calls[0]["prompt"] and "PROPOSAL" in calls[0]["prompt"]


def test_outdated_and_conflict_warnings(monkeypatch):
    use_hits(monkeypatch, HITS)
    fake_gemini(monkeypatch, {"answerable": True, "answer": "File by 31 March [4]. Another says April [1].", "sources_disagree": True})

    body = client.post("/api/ask", json={"question": "deadline"}).json()

    assert body["warnings"] == ["relies_on_outdated", "conflicting_sources"]


def test_unanswerable_or_uncited_answers_are_not_shown(monkeypatch):
    use_hits(monkeypatch, HITS)
    fake_gemini(monkeypatch, {"answerable": False, "answer": "", "sources_disagree": False})
    assert client.post("/api/ask", json={"question": "x"}).json()["status"] == "insufficient_evidence"

    fake_gemini(monkeypatch, {"answerable": True, "answer": "A claim with no source.", "sources_disagree": False})
    assert client.post("/api/ask", json={"question": "x"}).json()["status"] == "insufficient_evidence"


def test_search_errors_map_to_http_codes(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")

    def rate_limited(question, top_k):
        raise gemini.GeminiRateLimited("slow down")

    monkeypatch.setattr(documents, "search", rate_limited)
    assert client.post("/api/ask", json={"question": "x"}).status_code == 429

    def broken(question, top_k):
        raise gemini.GeminiError("boom")

    monkeypatch.setattr(documents, "search", broken)
    assert client.post("/api/ask", json={"question": "x"}).status_code == 502


def test_ask_validates_input():
    assert client.post("/api/ask", json={"question": ""}).status_code == 422
    assert client.post("/api/ask", json={"question": "x", "language": "de"}).status_code == 422


def test_simplify_keeps_only_existing_markers(monkeypatch):
    fake_gemini(monkeypatch, {"answer": "Bring your ID [1]. Banks check you [2] [5]."})

    body = client.post("/api/ask/simplify", json={"text": "You need ID [1]. Checks apply [2].", "language": "en"}).json()

    assert body["text"] == "Bring your ID [1]. Banks check you [2]."


def test_simplify_needs_a_key(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "")
    assert client.post("/api/ask/simplify", json={"text": "x [1]"}).status_code == 503


def test_renumber_handles_repeats():
    text, cited = answer._renumber("A [2]. B [2] and [1].", [hit("one"), hit("two")])
    assert text == "A [1]. B [1] and [2]."
    assert [h["document"] for h in cited] == ["two", "one"]
