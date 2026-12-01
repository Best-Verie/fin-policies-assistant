"""PDF -> blocks -> chunks -> (optional) embeddings.

Storage lives in app/documents.py; this module only turns a PDF into
chunks, so it can be tested without a database.
"""

from collections.abc import Callable
from pathlib import Path

from ..config import settings
from .chunking import chunk_blocks
from .models import Chunk, DocumentMetadata, EmbeddedChunk, IngestionResult, Language
from .pdf_extract import extract_blocks, group_by_language


def ingest_pdf(
    pdf_path: Path,
    metadata: DocumentMetadata,
    embed: bool = True,
    on_stage: Callable[[str], None] | None = None,
) -> IngestionResult:
    """Extract, chunk and (optionally) embed a PDF.

    `on_stage` is called with "chunking" and "embedding" as work progresses,
    so the admin screen can show where processing is.
    """
    blocks, page_count = extract_blocks(pdf_path)

    if on_stage:
        on_stage("chunking")
    streams = group_by_language(blocks)
    chunks: list[Chunk] = []
    for language, stream in streams.items():
        chunks.extend(chunk_blocks(stream, language, start_index=len(chunks)))

    stats = {
        "blocks": len(blocks),
        "chunks": len(chunks),
        **{f"chunks_{lang.value}": sum(1 for c in chunks if c.language == lang) for lang in Language},
    }

    final_chunks: list[Chunk] | list[EmbeddedChunk] = chunks
    model_name = None
    if embed and chunks:
        from .embeddings import embed_passages

        if on_stage:
            on_stage("embedding")
        vectors = embed_passages([c.text for c in chunks])
        final_chunks = [EmbeddedChunk(**c.model_dump(), embedding=v) for c, v in zip(chunks, vectors)]
        model_name = settings.embedding_model

    return IngestionResult(
        source_file=Path(pdf_path).name,
        metadata=metadata,
        page_count=page_count,
        embedding_model=model_name,
        chunks=final_chunks,
        stats=stats,
    )
