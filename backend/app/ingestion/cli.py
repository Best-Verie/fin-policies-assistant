"""Command line for ingestion and search.

    python -m app.ingestion.cli ingest path/to/doc.pdf --meta path/to/doc.meta.json
    python -m app.ingestion.cli search "What is the minimum capital for a bank?"
"""

import argparse
import json
import logging
import sys
from pathlib import Path

from .models import DocumentMetadata
from .pipeline import ingest_pdf, save_result, search


def _ingest(args: argparse.Namespace) -> int:
    pdf = Path(args.pdf)
    meta_path = Path(args.meta) if args.meta else pdf.with_suffix(".meta.json")
    if not meta_path.exists():
        print(f"Metadata file not found: {meta_path}", file=sys.stderr)
        print("See docs/examples/document.meta.example.json for the format.", file=sys.stderr)
        return 1

    metadata = DocumentMetadata.model_validate_json(meta_path.read_text(encoding="utf-8"))
    result = ingest_pdf(pdf, metadata, embed=not args.no_embed)
    out = save_result(result)
    print(f"Saved {len(result.chunks)} chunks to {out}")
    print(json.dumps(result.stats, indent=2))
    if result.stats.get("chunks_unknown"):
        print("Note: some chunks have language 'unknown'. Check them in the JSON output.")
    if result.stats.get("truncated_chunks"):
        print("Note: some chunks exceed 512 tokens and were truncated. Lower DEFAULT_MAX_WORDS.")
    return 0


def _search(args: argparse.Namespace) -> int:
    hits = search(args.question, top_k=args.top_k)
    if not hits:
        print("No embedded documents found. Run 'ingest' first.")
        return 1
    for rank, hit in enumerate(hits, 1):
        print(
            f"\n#{rank}  score {hit['score']}  |  {hit['document']} ({hit['institution']}, "
            f"{hit['legal_status']})  |  pages {hit['pages']}  |  {hit['language']}"
        )
        print(hit["text"][:400] + ("..." if len(hit["text"]) > 400 else ""))
    return 0


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    # Windows terminals default to a legacy code page; French accents need UTF-8.
    sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(prog="python -m app.ingestion.cli")
    sub = parser.add_subparsers(dest="command", required=True)

    p_ingest = sub.add_parser("ingest", help="Process a PDF into chunks and embeddings")
    p_ingest.add_argument("pdf")
    p_ingest.add_argument("--meta", help="Metadata JSON (default: <pdf name>.meta.json)")
    p_ingest.add_argument("--no-embed", action="store_true", help="Skip embeddings (fast check)")
    p_ingest.set_defaults(func=_ingest)

    p_search = sub.add_parser("search", help="Search ingested chunks")
    p_search.add_argument("question")
    p_search.add_argument("--top-k", type=int, default=5)
    p_search.set_defaults(func=_search)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
