import os

import pytest

from app.ingestion.chunking import chunk_blocks
from app.ingestion.language import detect_language
from app.ingestion.models import DocumentMetadata, Language, LegalStatus, TextBlock
from app.ingestion.pdf_extract import clean_text, extract_blocks, group_by_language
from app.ingestion.pipeline import ingest_pdf
from tests.conftest import EN_TEXT, FR_TEXT, RW_TEXT


# --- language detection ---------------------------------------------------


@pytest.mark.parametrize(
    "text, expected",
    [(RW_TEXT, Language.RW), (EN_TEXT, Language.EN), (FR_TEXT, Language.FR)],
)
def test_detects_each_language(text, expected):
    assert detect_language(text) == expected


def test_short_text_is_unknown():
    assert detect_language("Article 3") == Language.UNKNOWN


# --- PDF extraction --------------------------------------------------------


def test_clean_text_joins_hyphenated_words():
    assert clean_text("the regu-\nlation   of\nbanks") == "the regulation of banks"


def test_extract_separates_gazette_columns(trilingual_pdf):
    blocks, page_count = extract_blocks(trilingual_pdf)
    assert page_count == 2

    streams = group_by_language(blocks)
    assert set(streams) == {Language.RW, Language.EN, Language.FR}

    # Each stream holds only its own language's text.
    en_text = " ".join(b.text for b in streams[Language.EN])
    assert "minimum paid-up capital" in en_text
    assert "imari shingiro" not in en_text and "capital libéré" not in en_text


def test_headings_inherit_language_of_their_column(trilingual_pdf):
    blocks, _ = extract_blocks(trilingual_pdf)
    headings = {b.text: b.language for b in blocks if b.page == 1 and len(b.text.split()) <= 3}
    assert headings["Ingingo ya 1"] == Language.RW
    # "Article 1" appears in both the EN and FR columns; each keeps its own language.
    article_langs = {b.language for b in blocks if b.page == 1 and b.text == "Article 1"}
    assert article_langs == {Language.EN, Language.FR}


def test_page_numbers_are_dropped(trilingual_pdf):
    blocks, _ = extract_blocks(trilingual_pdf)
    assert all(b.text not in {"1", "2"} for b in blocks)


def test_pdf_without_text_raises(blank_pdf):
    with pytest.raises(ValueError, match="OCR"):
        extract_blocks(blank_pdf)


# --- chunking --------------------------------------------------------------


def _block(text: str, page: int) -> TextBlock:
    return TextBlock(page=page, text=text, bbox=(0, 0, 0, 0), language=Language.EN)


def test_chunks_respect_word_limit_and_track_pages():
    sentence = "The bank shall keep records of every transaction for ten years."  # 11 words
    blocks = [_block(" ".join([sentence] * 4), page) for page in (1, 2, 3)]

    chunks = chunk_blocks(blocks, Language.EN, max_words=30, overlap_words=12)

    assert len(chunks) > 1
    assert all(c.word_count <= 30 for c in chunks)
    assert chunks[0].page_start == 1
    assert chunks[-1].page_end == 3
    assert [c.chunk_index for c in chunks] == list(range(len(chunks)))
    # Overlap: the last sentence of one chunk opens the next.
    assert chunks[1].text.startswith(sentence)


def test_new_article_starts_new_chunk():
    filler = " ".join(["The institution shall comply with this provision."] * 8)  # 56 words
    blocks = [
        _block("Article 1: Scope. " + filler, 1),
        _block("Article 2: Definitions. " + filler, 1),
    ]

    chunks = chunk_blocks(blocks, Language.EN, max_words=250)

    assert len(chunks) == 2
    assert chunks[0].text.startswith("Article 1")
    assert chunks[1].text.startswith("Article 2")  # no overlap carried across articles


# --- pipeline --------------------------------------------------------------


def _metadata() -> DocumentMetadata:
    return DocumentMetadata(
        title="Test regulation", institution="BNR", legal_status=LegalStatus.REGULATION
    )


def test_pipeline_without_embeddings(trilingual_pdf):
    result = ingest_pdf(trilingual_pdf, _metadata(), embed=False)

    assert result.page_count == 2
    assert result.embedding_model is None
    for lang in ("rw", "en", "fr"):
        assert result.stats[f"chunks_{lang}"] >= 1
    assert result.stats["chunks_unknown"] == 0
    # Two articles per language, one per page -> each chunk stays on a single page.
    assert all(c.page_start == c.page_end for c in result.chunks)


# --- embeddings (downloads ~1 GB on first run) -------------------------------

slow = pytest.mark.skipif(os.environ.get("RUN_SLOW") != "1", reason="set RUN_SLOW=1 to run")


@slow
def test_embeddings_rank_relevant_passage_first():
    from app.ingestion.embeddings import embed_passages, embed_query

    passages = [EN_TEXT, "The weather in Kigali is usually mild throughout the year."]
    vectors = embed_passages(passages)
    assert vectors.shape == (2, 768)

    scores = vectors @ embed_query("What is the minimum capital a bank must have?")
    assert scores[0] > scores[1]


@slow
def test_cross_language_retrieval():
    """An English question should still find the matching Kinyarwanda and French text."""
    from app.ingestion.embeddings import embed_passages, embed_query

    unrelated = "Ikirere cy'i Kigali gikunze kuba cyiza umwaka wose."
    vectors = embed_passages([RW_TEXT, FR_TEXT, unrelated])
    scores = vectors @ embed_query("minimum capital required for a bank licence")
    assert scores[0] > scores[2]
    assert scores[1] > scores[2]
