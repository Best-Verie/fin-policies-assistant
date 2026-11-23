"""Extract text blocks from a PDF, tagged with page number and language.

Rwanda's Official Gazette often prints the same law in Kinyarwanda, English and
French side by side in columns. Reading such a page top-to-bottom mixes the three
languages line by line. Instead we keep PyMuPDF's text blocks (each block stays
inside one column), tag each block's language, and later group blocks by language.
"""

import re
from pathlib import Path

import pymupdf

from .language import detect_language
from .models import Language, TextBlock

# How close two blocks' left edges must be (in PDF points) to count as one column.
COLUMN_TOLERANCE = 40.0

_HYPHEN_BREAK_RE = re.compile(r"(\w)-\n(\w)")
_WHITESPACE_RE = re.compile(r"\s+")
_PAGE_NUMBER_RE = re.compile(r"^\s*(page\s*)?\d+\s*(/\s*\d+)?\s*$", re.IGNORECASE)


def clean_text(raw: str) -> str:
    """Join words split across lines ("regu-\\nlation") and collapse whitespace."""
    text = _HYPHEN_BREAK_RE.sub(r"\1\2", raw)
    return _WHITESPACE_RE.sub(" ", text).strip()


def _is_noise(text: str) -> bool:
    return not text or _PAGE_NUMBER_RE.match(text) is not None


def _fill_unknown_languages(blocks: list[TextBlock]) -> None:
    """Short blocks (headings like "Article 3") can't be detected on their own.

    Give them the language of the nearest block below them in the same column,
    since a heading belongs to the text that follows it. Fall back to the nearest
    block above.
    """
    for block in blocks:
        if block.language != Language.UNKNOWN:
            continue
        same_column = [
            other
            for other in blocks
            if other is not block
            and other.language != Language.UNKNOWN
            and abs(other.bbox[0] - block.bbox[0]) <= COLUMN_TOLERANCE
        ]
        below = [b for b in same_column if b.bbox[1] >= block.bbox[1]]
        above = [b for b in same_column if b.bbox[1] < block.bbox[1]]
        if below:
            block.language = min(below, key=lambda b: b.bbox[1]).language
        elif above:
            block.language = max(above, key=lambda b: b.bbox[1]).language


def extract_blocks(pdf_path: str | Path) -> tuple[list[TextBlock], int]:
    """Return all text blocks in reading order, plus the page count.

    Raises ValueError if the PDF has no extractable text (likely a scan that
    needs OCR, which is not supported yet).
    """
    blocks: list[TextBlock] = []
    with pymupdf.open(pdf_path) as doc:
        page_count = doc.page_count
        for page_index, page in enumerate(doc):
            page_blocks: list[TextBlock] = []
            # Each entry: (x0, y0, x1, y1, text, block_no, block_type); type 0 = text
            for x0, y0, x1, y1, raw, _no, block_type in page.get_text("blocks"):
                if block_type != 0:
                    continue
                text = clean_text(raw)
                if _is_noise(text):
                    continue
                page_blocks.append(
                    TextBlock(
                        page=page_index + 1,
                        text=text,
                        bbox=(x0, y0, x1, y1),
                        language=detect_language(text),
                    )
                )
            _fill_unknown_languages(page_blocks)
            # Top to bottom. Language columns are separated later by
            # group_by_language, so sorting on y alone keeps each stream in order
            # and is not thrown off by indented paragraphs.
            # Limitation: a single-language page laid out in two columns would
            # interleave; policy documents rarely use that layout.
            page_blocks.sort(key=lambda b: (b.bbox[1], b.bbox[0]))
            blocks.extend(page_blocks)

    if not blocks:
        raise ValueError(
            f"No text found in {pdf_path}. It is probably a scanned PDF and needs OCR."
        )
    return blocks, page_count


def group_by_language(blocks: list[TextBlock]) -> dict[Language, list[TextBlock]]:
    """Split blocks into one stream per language, keeping reading order."""
    streams: dict[Language, list[TextBlock]] = {}
    for block in blocks:
        streams.setdefault(block.language, []).append(block)
    return streams
