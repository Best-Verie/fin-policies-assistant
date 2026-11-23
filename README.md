# Rwanda Financial Policy Assistant

A learning project: a multilingual (English, French, Kinyarwanda) RAG assistant that answers questions about Rwanda's financial policies with citations to official documents.

Full requirements: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)

## Current status

**Phase 1: Foundation.** The pieces are wired together, but there is no document ingestion or RAG yet.

- `backend/`: FastAPI app with health checks and a Claude test endpoint
- `frontend/`: React + TypeScript + Tailwind status page
- `db/`: Postgres 16 with pgvector, run through Docker Compose

## Prerequisites

- Python 3.12
- Node.js 22+
- Docker Desktop (for the database)
- An Anthropic API key

## Setup

All commands are PowerShell, run from the project root.

### 1. Environment file

```powershell
Copy-Item .env.example .env
```

Open `.env` and set `ANTHROPIC_API_KEY`.

### 2. Database

```powershell
docker compose up -d db
```

The first start enables the `vector` extension automatically (see `db/init/`).

### 3. Backend (http://localhost:8000)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### 4. Frontend (http://localhost:5173)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The page shows a green or red dot for the API and the database, and has a box for sending a test message to Claude.

## Tests

```powershell
cd backend
.\.venv\Scripts\python -m pytest
```

## API endpoints (Phase 1)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/api/health` | API is running |
| GET | `/api/health/db` | Postgres reachable and pgvector installed |
| POST | `/api/claude/ping` | Send `{"message": "..."}` to Claude, get the reply back |

## Phase 2: Document ingestion (no database yet)

Until Docker is available, processed documents are saved as JSON in `data/processed/`, and search runs in memory. The pgvector step replaces only the save/load functions in `backend/app/ingestion/pipeline.py`.

**How a PDF is processed** (`backend/app/ingestion/`):

1. `pdf_extract.py`: pulls text blocks from each page, joins hyphenated words, drops page numbers.
2. `language.py`: tags each block as `rw`, `en` or `fr` by counting common words. Gazette pages print three language columns side by side; tagging blocks keeps those columns from mixing.
3. `chunking.py`: groups each language's text into chunks of up to 250 words, built from whole sentences, with a new chunk at each "Article N" / "Ingingo ya N". Each chunk keeps its page range.
4. `embeddings.py`: multilingual-e5 vectors with the required `passage:` / `query:` prefixes.

**Try it.** Put a PDF in `data/raw/` and a metadata file next to it named `<same name>.meta.json` (copy [docs/examples/document.meta.example.json](docs/examples/document.meta.example.json)). Then, from `backend/`:

```powershell
.\.venv\Scripts\python -m app.ingestion.cli ingest ..\data\raw\my-doc.pdf
```

```powershell
.\.venv\Scripts\python -m app.ingestion.cli search "What is the minimum capital for a bank?"
```

The first `ingest` downloads the embedding model (about 1 GB). Add `--no-embed` to check extraction and chunking quickly without it.

**Known limits:** scanned PDFs (no text layer) are rejected with an OCR message. Tables come out as plain text.

Slow tests that load the real model:

```powershell
$env:RUN_SLOW = "1"; .\.venv\Scripts\python -m pytest; Remove-Item Env:RUN_SLOW
```

## Next: Phase 3

Answer questions with Claude using the retrieved chunks, with citations to document and page.
