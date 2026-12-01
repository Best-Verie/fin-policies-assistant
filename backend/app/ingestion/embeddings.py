"""Search vectors from Gemini's embedding model.

Documents and questions use different task types (RETRIEVAL_DOCUMENT vs
RETRIEVAL_QUERY); mixing them up noticeably hurts search, so always go through
these helpers.
"""

import math

from ..config import settings
from ..gemini import GeminiError, GeminiNotConfigured, GeminiRateLimited, get_client

BATCH_SIZE = 100  # the API's limit per request


def _normalize(values: list[float]) -> list[float]:
    # Gemini only normalizes full-size vectors; shortened ones need it here so
    # cosine distance in pgvector behaves.
    norm = math.sqrt(sum(v * v for v in values)) or 1.0
    return [v / norm for v in values]


def _embed(texts: list[str], task_type: str) -> list[list[float]]:
    if not settings.gemini_api_key:
        raise GeminiNotConfigured("GEMINI_API_KEY is not set; it is needed to embed text")

    from google.genai import errors, types

    config = types.EmbedContentConfig(task_type=task_type, output_dimensionality=settings.embedding_dim)
    vectors: list[list[float]] = []
    for start in range(0, len(texts), BATCH_SIZE):
        batch = texts[start : start + BATCH_SIZE]
        try:
            result = get_client().models.embed_content(model=settings.embedding_model, contents=batch, config=config)
        except errors.APIError as exc:
            if exc.code == 429:
                raise GeminiRateLimited("Gemini embedding rate limit hit, try again shortly") from exc
            raise GeminiError(f"Gemini embedding failed ({exc.code})") from exc
        except Exception as exc:
            raise GeminiError("Could not reach the Gemini API") from exc
        got = [e.values for e in result.embeddings or []]
        if len(got) != len(batch):
            raise GeminiError(f"Gemini returned {len(got)} vectors for {len(batch)} texts")
        vectors.extend(_normalize(list(v)) for v in got)
    return vectors


def embed_passages(texts: list[str]) -> list[list[float]]:
    return _embed(texts, "RETRIEVAL_DOCUMENT")


def embed_query(question: str) -> list[float]:
    return _embed([question], "RETRIEVAL_QUERY")[0]
