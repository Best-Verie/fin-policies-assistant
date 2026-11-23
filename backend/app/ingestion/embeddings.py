"""multilingual-e5 embeddings.

e5 was trained with prefixes: "passage: " for documents and "query: " for
questions. Leaving them out noticeably hurts retrieval, so always go through
these helpers instead of calling the model directly.
"""

import logging
from functools import lru_cache

import numpy as np

from ..config import settings

log = logging.getLogger(__name__)

MAX_TOKENS = 512


@lru_cache(maxsize=1)
def _model():
    # Imported here so the API can start without loading torch.
    from sentence_transformers import SentenceTransformer

    log.info("Loading embedding model %s (first run downloads ~1 GB)", settings.embedding_model)
    model = SentenceTransformer(settings.embedding_model)
    dim = model.get_sentence_embedding_dimension()
    if dim != settings.embedding_dim:
        raise ValueError(
            f"{settings.embedding_model} produces {dim}-dim vectors but EMBEDDING_DIM={settings.embedding_dim}"
        )
    return model


def count_truncated(texts: list[str]) -> int:
    """How many passages exceed the model's 512-token limit (their tail is ignored)."""
    tokenizer = _model().tokenizer
    return sum(1 for t in texts if len(tokenizer.encode("passage: " + t)) > MAX_TOKENS)


def embed_passages(texts: list[str], batch_size: int = 16) -> np.ndarray:
    return _model().encode(
        ["passage: " + t for t in texts],
        batch_size=batch_size,
        normalize_embeddings=True,
        show_progress_bar=len(texts) > batch_size,
    )


def embed_query(question: str) -> np.ndarray:
    return _model().encode("query: " + question, normalize_embeddings=True)
