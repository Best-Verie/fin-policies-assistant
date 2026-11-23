from datetime import date
from enum import StrEnum

from pydantic import BaseModel, Field, HttpUrl


class Language(StrEnum):
    EN = "en"
    FR = "fr"
    RW = "rw"  # Kinyarwanda
    UNKNOWN = "unknown"


class LegalStatus(StrEnum):
    """What kind of document this is. Drives how the assistant may present it.

    A PROPOSAL must never be presented as an active legal requirement.
    """

    LAW = "law"
    REGULATION = "regulation"
    POLICY = "policy"
    GUIDELINE = "guideline"
    PROPOSAL = "proposal"
    EXPLANATORY = "explanatory"


class DocumentMetadata(BaseModel):
    title: str
    institution: str  # e.g. "BNR", "MINECOFIN", "RRA", "CMA"
    legal_status: LegalStatus
    publication_date: date | None = None
    effective_date: date | None = None
    version: str | None = None
    original_languages: list[Language] = Field(default_factory=list)
    source_url: HttpUrl | None = None
    is_current: bool = True
    superseded_by: str | None = None  # title or ID of the newer document


class TextBlock(BaseModel):
    """One block of text as laid out on a PDF page."""

    page: int  # 1-based, matches what a reader sees
    text: str
    bbox: tuple[float, float, float, float]  # x0, y0, x1, y1 in PDF points
    language: Language = Language.UNKNOWN


class Chunk(BaseModel):
    chunk_index: int
    text: str
    language: Language
    page_start: int
    page_end: int
    word_count: int


class EmbeddedChunk(Chunk):
    embedding: list[float]


class IngestionResult(BaseModel):
    source_file: str
    metadata: DocumentMetadata
    page_count: int
    embedding_model: str | None
    chunks: list[EmbeddedChunk] | list[Chunk]
    stats: dict[str, int]
