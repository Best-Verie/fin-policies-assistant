"""Documents in Postgres: listing, background processing of uploads, and
vector search over their chunks."""

import logging
import re
import unicodedata
from pathlib import Path

from .db import connect, vector_literal
from .gemini import GeminiError, GeminiNotConfigured
from .ingestion import pipeline
from .ingestion.models import DocumentMetadata, EmbeddedChunk

log = logging.getLogger(__name__)

STAGES = ("uploaded", "extracting", "chunking", "embedding", "ready", "failed")

_SELECT = """
SELECT d.id, d.slug, d.title, d.institution, d.legal_status, d.publication_date, d.effective_date,
       d.version, d.original_languages, d.source_url, d.is_current, d.page_count, d.status,
       d.failure_reason, d.source_file, d.created_at, d.updated_at,
       s.slug AS replaced_by, s.title AS replaced_by_title,
       count(c.id) FILTER (WHERE c.language = 'rw') AS chunks_rw,
       count(c.id) FILTER (WHERE c.language = 'en') AS chunks_en,
       count(c.id) FILTER (WHERE c.language = 'fr') AS chunks_fr
FROM documents d
LEFT JOIN documents s ON s.id = d.superseded_by
LEFT JOIN chunks c ON c.document_id = d.id
"""
_GROUP = " GROUP BY d.id, s.slug, s.title"


def _iso(value) -> str | None:
    return value.isoformat() if value else None


def _out(row: dict, admin: bool = False) -> dict:
    doc = {
        "id": row["slug"],
        "title": row["title"],
        "institution": row["institution"],
        "legal_status": row["legal_status"],
        "publication_date": _iso(row["publication_date"]),
        "effective_date": _iso(row["effective_date"]),
        "version": row["version"],
        "original_languages": list(row["original_languages"] or []),
        "page_count": row["page_count"] or 0,
        "is_current": row["is_current"],
        "source_url": row["source_url"],
        "replaced_by": row["replaced_by"],
        "replaced_by_title": row["replaced_by_title"],
    }
    if admin:
        doc |= {
            "db_id": row["id"],
            "status": row["status"],
            "failure_reason": row["failure_reason"],
            "source_file": row["source_file"],
            "created_at": _iso(row["created_at"]),
            "updated_at": _iso(row["updated_at"]),
            "chunks": {"rw": row["chunks_rw"], "en": row["chunks_en"], "fr": row["chunks_fr"]},
        }
    return doc


def list_documents(admin: bool = False) -> list[dict]:
    where = "" if admin else " WHERE d.status = 'ready'"
    with connect() as conn:
        rows = conn.execute(_SELECT + where + _GROUP + " ORDER BY d.created_at DESC").fetchall()
    return [_out(r, admin) for r in rows]


def get_document(slug: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(_SELECT + " WHERE d.slug = %s AND d.status = 'ready'" + _GROUP, (slug,)).fetchone()
    return _out(row) if row else None


def slugify(title: str) -> str:
    ascii_title = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_title.lower()).strip("-")
    return slug[:80] or "document"


def create_document(meta: DocumentMetadata, source_file: str, superseded_by: str | None, uploaded_by: int) -> dict:
    """Insert the document row; processing happens afterwards in the background."""
    base = slugify(meta.title)
    with connect() as conn:
        taken = {r["slug"] for r in conn.execute("SELECT slug FROM documents WHERE slug LIKE %s", (base + "%",))}
        slug, n = base, 2
        while slug in taken:
            slug, n = f"{base}-{n}", n + 1

        newer_id = None
        if superseded_by:
            newer = conn.execute("SELECT id FROM documents WHERE slug = %s", (superseded_by,)).fetchone()
            if not newer:
                raise ValueError(f"No document with id '{superseded_by}' to supersede this one")
            newer_id = newer["id"]

        row = conn.execute(
            """INSERT INTO documents (slug, title, institution, legal_status, publication_date, effective_date,
                   version, original_languages, source_url, is_current, superseded_by, source_file, uploaded_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
            (
                slug, meta.title, meta.institution, meta.legal_status.value, meta.publication_date,
                meta.effective_date, meta.version, [lang.value for lang in meta.original_languages],
                str(meta.source_url) if meta.source_url else None,
                meta.is_current and newer_id is None, newer_id, source_file, uploaded_by,
            ),
        ).fetchone()
    return {"db_id": row["id"], "id": slug}


def _set_status(doc_id: int, status: str, **fields) -> None:
    sets = ["status = %s", "updated_at = now()"] + [f"{k} = %s" for k in fields]
    with connect() as conn:
        conn.execute(f"UPDATE documents SET {', '.join(sets)} WHERE id = %s", (status, *fields.values(), doc_id))


def _store_chunks(doc_id: int, chunks: list[EmbeddedChunk]) -> None:
    with connect() as conn:
        conn.execute("DELETE FROM chunks WHERE document_id = %s", (doc_id,))
        with conn.cursor() as cur:
            cur.executemany(
                """INSERT INTO chunks (document_id, chunk_index, language, page_start, page_end, word_count, text, embedding)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s::vector)""",
                [
                    (doc_id, c.chunk_index, c.language.value, c.page_start, c.page_end, c.word_count, c.text, vector_literal(c.embedding))
                    for c in chunks
                ],
            )


def process_document(doc_id: int, pdf_path: Path, meta: DocumentMetadata) -> None:
    """Run in the background after an upload. Always leaves a final status."""
    try:
        _set_status(doc_id, "extracting")
        result = pipeline.ingest_pdf(pdf_path, meta, embed=True, on_stage=lambda stage: _set_status(doc_id, stage))
        chunks = [c for c in result.chunks if isinstance(c, EmbeddedChunk)]
        if not chunks:
            raise ValueError("No text could be split into passages")
        _store_chunks(doc_id, chunks)
        _set_status(doc_id, "ready", page_count=result.page_count, failure_reason=None)
    except (ValueError, GeminiError, GeminiNotConfigured) as exc:
        log.warning("Processing document %s failed: %s", doc_id, exc)
        _set_status(doc_id, "failed", failure_reason=str(exc))
    except Exception:
        log.exception("Processing document %s crashed", doc_id)
        _set_status(doc_id, "failed", failure_reason="Unexpected error while processing. Check the server log.")
    finally:
        pdf_path.unlink(missing_ok=True)


def delete_document(slug: str) -> bool:
    with connect() as conn:
        return conn.execute("DELETE FROM documents WHERE slug = %s", (slug,)).rowcount > 0


def search(question: str, top_k: int = 5) -> list[dict]:
    """Nearest chunks by cosine distance, from documents that finished processing."""
    from .ingestion.embeddings import embed_query

    query = vector_literal(embed_query(question))
    with connect() as conn:
        rows = conn.execute(
            """SELECT c.text, c.language, c.page_start, c.page_end,
                      1 - (c.embedding <=> %(q)s::vector) AS score,
                      d.slug, d.title, d.institution, d.legal_status, d.publication_date, d.effective_date,
                      d.is_current, d.source_url, d.original_languages, s.slug AS replaced_by
               FROM chunks c
               JOIN documents d ON d.id = c.document_id
               LEFT JOIN documents s ON s.id = d.superseded_by
               WHERE d.status = 'ready'
               ORDER BY c.embedding <=> %(q)s::vector
               LIMIT %(k)s""",
            {"q": query, "k": top_k},
        ).fetchall()
    return [
        {
            "score": round(float(r["score"]), 4),
            "document": r["title"],
            "institution": r["institution"],
            "legal_status": r["legal_status"],
            "pages": f"{r['page_start']}-{r['page_end']}",
            "language": r["language"],
            "text": r["text"],
            "doc_id": r["slug"],
            "publication_date": _iso(r["publication_date"]),
            "effective_date": _iso(r["effective_date"]),
            "is_current": r["is_current"],
            "source_url": r["source_url"],
            "original_languages": list(r["original_languages"] or []),
            "replaced_by": r["replaced_by"],
        }
        for r in rows
    ]
