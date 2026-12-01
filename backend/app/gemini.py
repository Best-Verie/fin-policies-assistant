"""Thin wrapper around Google's Gemini API (google-genai SDK).

Kept in one place so the rest of the app never imports the SDK directly and
tests can replace `generate_json` with a fake.
"""

from functools import lru_cache
from typing import TypeVar

from pydantic import BaseModel

from .config import settings

T = TypeVar("T", bound=BaseModel)


class GeminiNotConfigured(Exception):
    pass


class GeminiRateLimited(Exception):
    pass


class GeminiError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.gemini_api_key)


@lru_cache(maxsize=1)
def _client(api_key: str):
    from google import genai

    return genai.Client(api_key=api_key)


def generate_json(system: str, prompt: str, schema: type[T]) -> T:
    """Ask Gemini for a JSON reply that matches `schema`."""
    if not settings.gemini_api_key:
        raise GeminiNotConfigured("GEMINI_API_KEY is not set in .env")

    from google.genai import errors, types

    try:
        response = _client(settings.gemini_api_key).models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system,
                response_mime_type="application/json",
                response_schema=schema,
                temperature=0.2,
            ),
        )
    except errors.ClientError as exc:
        if exc.code == 429:
            raise GeminiRateLimited("Gemini rate limit hit, try again shortly") from exc
        raise GeminiError(f"Gemini rejected the request ({exc.code})") from exc
    except errors.ServerError as exc:
        raise GeminiError(f"Gemini server error ({exc.code})") from exc
    except Exception as exc:  # network problems and anything else from the SDK
        raise GeminiError("Could not reach the Gemini API") from exc

    parsed = response.parsed
    if isinstance(parsed, schema):
        return parsed
    if response.text:
        return schema.model_validate_json(response.text)
    raise GeminiError("Gemini returned an empty response")
