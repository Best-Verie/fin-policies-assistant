"""Split a language stream of text blocks into retrieval-sized chunks.

Rules:
- Chunks are built from whole sentences, so a chunk never ends mid-sentence
  (unless one sentence alone is longer than the limit).
- A new legal article ("Article 5", "Ingingo ya 5") starts a new chunk, so one
  chunk usually covers one provision. That makes citations precise.
- Consecutive chunks share a little overlap so context isn't lost at the edges.
- Every chunk records the pages it came from.

multilingual-e5 reads at most 512 tokens. Kinyarwanda words split into more
tokens than English ones, so the default word limit is set well below 512.
"""

import re
from dataclasses import dataclass

from .models import Chunk, Language, TextBlock

DEFAULT_MAX_WORDS = 250
DEFAULT_OVERLAP_WORDS = 40
# Break at a new article unless the current chunk is only a title or heading.
# Many legal articles are a single short sentence, so keep this low.
MIN_WORDS_BEFORE_ARTICLE_BREAK = 10

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.;:!?])\s+")
_ARTICLE_RE = re.compile(r"^(article|ingingo\s+ya|art\.)\s*\d+", re.IGNORECASE)


@dataclass
class _Unit:
    text: str
    page: int
    words: int
    starts_article: bool


def _split_long(text: str, page: int, max_words: int) -> list[_Unit]:
    words = text.split()
    return [
        _Unit(" ".join(words[i : i + max_words]), page, len(words[i : i + max_words]), False)
        for i in range(0, len(words), max_words)
    ]


def _to_units(blocks: list[TextBlock], max_words: int) -> list[_Unit]:
    units: list[_Unit] = []
    for block in blocks:
        for i, sentence in enumerate(_SENTENCE_SPLIT_RE.split(block.text)):
            sentence = sentence.strip()
            if not sentence:
                continue
            n = len(sentence.split())
            starts_article = i == 0 and bool(_ARTICLE_RE.match(sentence))
            if n > max_words:
                parts = _split_long(sentence, block.page, max_words)
                parts[0].starts_article = starts_article
                units.extend(parts)
            else:
                units.append(_Unit(sentence, block.page, n, starts_article))
    return units


def chunk_blocks(
    blocks: list[TextBlock],
    language: Language,
    start_index: int = 0,
    max_words: int = DEFAULT_MAX_WORDS,
    overlap_words: int = DEFAULT_OVERLAP_WORDS,
) -> list[Chunk]:
    units = _to_units(blocks, max_words)
    chunks: list[Chunk] = []
    current: list[_Unit] = []

    def flush() -> None:
        if not current:
            return
        chunks.append(
            Chunk(
                chunk_index=start_index + len(chunks),
                text=" ".join(u.text for u in current),
                language=language,
                page_start=min(u.page for u in current),
                page_end=max(u.page for u in current),
                word_count=sum(u.words for u in current),
            )
        )

    def overlap_tail() -> list[_Unit]:
        tail: list[_Unit] = []
        total = 0
        for unit in reversed(current):
            if total + unit.words > overlap_words:
                break
            tail.insert(0, unit)
            total += unit.words
        return tail

    for unit in units:
        current_words = sum(u.words for u in current)

        if unit.starts_article and current_words >= MIN_WORDS_BEFORE_ARTICLE_BREAK:
            flush()
            current = []  # no overlap across articles: each provision stands alone
        elif current_words + unit.words > max_words:
            flush()
            current = overlap_tail()
            # Never let overlap push the new chunk past the limit.
            while current and sum(u.words for u in current) + unit.words > max_words:
                current.pop(0)

        current.append(unit)

    flush()
    return chunks
