import pytest
from google.genai import errors
from pydantic import BaseModel

from app import gemini
from app.config import settings


class Reply(BaseModel):
    answer: str


class FakeResponse:
    def __init__(self, text: str):
        self.text = text
        self.parsed = None


def api_error(cls, code: int):
    return cls(code, {"error": {"code": code, "message": "test", "status": "TEST"}})


def fake_client(monkeypatch, outcomes: dict):
    """outcomes maps model name -> exception to raise, or reply text."""
    tried = []

    class Models:
        def generate_content(self, model, contents, config):
            tried.append(model)
            outcome = outcomes[model]
            if isinstance(outcome, Exception):
                raise outcome
            return FakeResponse(outcome)

    class Client:
        models = Models()

    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(gemini, "_client", lambda key: Client())
    return tried


@pytest.fixture(autouse=True)
def models(monkeypatch):
    monkeypatch.setattr(settings, "gemini_model", "main")
    monkeypatch.setattr(settings, "gemini_fallback_models", "backup, spare")


def test_falls_back_when_the_main_model_is_busy(monkeypatch):
    tried = fake_client(monkeypatch, {"main": api_error(errors.ServerError, 503), "backup": '{"answer": "ok"}'})
    assert gemini.generate_json("sys", "q", Reply).answer == "ok"
    assert tried == ["main", "backup"]


def test_all_busy_raises_a_clear_error(monkeypatch):
    fake_client(monkeypatch, {m: api_error(errors.ServerError, 503) for m in ["main", "backup", "spare"]})
    with pytest.raises(gemini.GeminiError, match="busy"):
        gemini.generate_json("sys", "q", Reply)


def test_rate_limits_everywhere_raise_rate_limited(monkeypatch):
    fake_client(monkeypatch, {m: api_error(errors.ClientError, 429) for m in ["main", "backup", "spare"]})
    with pytest.raises(gemini.GeminiRateLimited):
        gemini.generate_json("sys", "q", Reply)


def test_other_errors_do_not_fall_back(monkeypatch):
    tried = fake_client(monkeypatch, {"main": api_error(errors.ClientError, 404)})
    with pytest.raises(gemini.GeminiError, match="404"):
        gemini.generate_json("sys", "q", Reply)
    assert tried == ["main"]


def test_models_to_try_skips_duplicates(monkeypatch):
    monkeypatch.setattr(settings, "gemini_fallback_models", "main, backup,,")
    assert gemini.models_to_try() == ["main", "backup"]
