"""Thin wrapper around Google's Gemini API (google-genai SDK).

Kept in one place so the rest of the app never imports the SDK directly and
tests can replace `generate_json` with a fake.
"""

import logging
from functools import lru_cache
from typing import TypeVar

from pydantic import BaseModel

from .config import settings

T = TypeVar("T", bound=BaseModel)
log = logging.getLogger(__name__)


class GeminiNotConfigured(Exception):
    pass


class GeminiRateLimited(Exception):
    pass


class GeminiError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.gemini_api_key)


REQUEST_TIMEOUT_MS = 30_000


@lru_cache(maxsize=1)
def _client(api_key: str):
    from google import genai
    from google.genai import types

    # Without a timeout a stuck request would hold the reader's question forever.
    return genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS))


def get_client():
    return _client(settings.gemini_api_key)


def models_to_try() -> list[str]:
    fallbacks = [m.strip() for m in settings.gemini_fallback_models.split(",") if m.strip()]
    return list(dict.fromkeys([settings.gemini_model, *fallbacks]))


def generate_json(system: str, prompt: str, schema: type[T]) -> T:
    """Ask Gemini for a JSON reply that matches `schema`.

    Tries the main model, then each fallback, while models report that they
    are overloaded (503) or rate-limited (429).
    """
    if not settings.gemini_api_key:
        raise GeminiNotConfigured("GEMINI_API_KEY is not set in .env")

    from google.genai import errors, types

    config = types.GenerateContentConfig(
        system_instruction=system,
        response_mime_type="application/json",
        response_schema=schema,
        temperature=0.2,
    )
    busy: Exception | None = None
    for model in models_to_try():
        try:
            response = _client(settings.gemini_api_key).models.generate_content(model=model, contents=prompt, config=config)
            break
        except errors.APIError as exc:
            if exc.code in (429, 503):
                log.warning("Gemini model %s unavailable (%s), trying the next one", model, exc.code)
                busy = exc
                continue
            if isinstance(exc, errors.ClientError):
                raise GeminiError(f"Gemini rejected the request ({exc.code})") from exc
            raise GeminiError(f"Gemini server error ({exc.code})") from exc
        except Exception as exc:  # network problems and anything else from the SDK
            raise GeminiError("Could not reach the Gemini API") from exc
    else:
        if getattr(busy, "code", None) == 429:
            raise GeminiRateLimited("Gemini rate limit hit, try again shortly") from busy
        raise GeminiError("Every Gemini model is busy right now, try again shortly") from busy

    parsed = response.parsed
    if isinstance(parsed, schema):
        return parsed
    if response.text:
        return schema.model_validate_json(response.text)
    raise GeminiError("Gemini returned an empty response")
