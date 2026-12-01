"""PDF -> blocks -> chunks -> (optional) embeddings.

Until the database is available, results are saved as JSON files in
data/processed/. Swapping that for a pgvector insert later only touches
save_result / load_results.
"""

import json
from pathlib import Path

import numpy as np

from ..config import settings
from .chunking import chunk_blocks
from .models import Chunk, DocumentMetadata, EmbeddedChunk, IngestionResult, Language
from .pdf_extract import extract_blocks, group_by_language

PROJECT_ROOT = Path(__file__).resolve().parents[3]
PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"


def ingest_pdf(pdf_path: Path, metadata: DocumentMetadata, embed: bool = True) -> IngestionResult:
    blocks, page_count = extract_blocks(pdf_path)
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
        from .embeddings import count_truncated, embed_passages

        texts = [c.text for c in chunks]
        stats["truncated_chunks"] = count_truncated(texts)
        vectors = embed_passages(texts)
        final_chunks = [
            EmbeddedChunk(**c.model_dump(), embedding=v.tolist()) for c, v in zip(chunks, vectors)
        ]
        model_name = settings.embedding_model

    return IngestionResult(
        source_file=pdf_path.name,
        metadata=metadata,
        page_count=page_count,
        embedding_model=model_name,
        chunks=final_chunks,
        stats=stats,
    )


def save_result(result: IngestionResult, out_dir: Path | None = None) -> Path:
    out_dir = out_dir or PROCESSED_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / (Path(result.source_file).stem + ".json")
    out_path.write_text(result.model_dump_json(indent=2), encoding="utf-8")
    return out_path


def load_results(in_dir: Path | None = None) -> list[IngestionResult]:
    in_dir = in_dir or PROCESSED_DIR
    if not in_dir.exists():
        return []
    return [
        IngestionResult.model_validate(json.loads(p.read_text(encoding="utf-8")))
        for p in sorted(in_dir.glob("*.json"))
    ]


def search(question: str, top_k: int = 5, in_dir: Path | None = None) -> list[dict]:
    """Brute-force cosine search over saved chunks. Stand-in for pgvector."""
    from .embeddings import embed_query

    rows: list[tuple[IngestionResult, EmbeddedChunk]] = [
        (doc, chunk)
        for doc in load_results(in_dir)
        for chunk in doc.chunks
        if isinstance(chunk, EmbeddedChunk)
    ]
    if not rows:
        return []

    matrix = np.array([chunk.embedding for _, chunk in rows], dtype=np.float32)
    # Vectors are normalized, so the dot product is the cosine similarity.
    scores = matrix @ embed_query(question)
    best = np.argsort(-scores)[:top_k]
    return [_hit(rows[i][0], rows[i][1], float(scores[i])) for i in best]


def _hit(doc: IngestionResult, chunk: EmbeddedChunk, score: float) -> dict:
    meta = doc.metadata
    return {
        "score": round(score, 4),
        "document": meta.title,
        "institution": meta.institution,
        "legal_status": meta.legal_status.value,
        "pages": f"{chunk.page_start}-{chunk.page_end}",
        "language": chunk.language.value,
        "text": chunk.text,
        # Metadata the answer card needs for its citations.
        "doc_id": Path(doc.source_file).stem,
        "publication_date": meta.publication_date.isoformat() if meta.publication_date else None,
        "effective_date": meta.effective_date.isoformat() if meta.effective_date else None,
        "is_current": meta.is_current,
        "source_url": str(meta.source_url) if meta.source_url else None,
    }
