# Rwanda Financial Policy Assistant

A learning project: a multilingual (English, French, Kinyarwanda) RAG assistant that answers questions about Rwanda's financial policies with citations to official documents.

Full requirements: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)

## Current status

**Phase 3: Answers.** PDFs are ingested and searched, and `/api/ask` returns a short answer with citations. Google Gemini writes the answer; without a Gemini key, the app returns the best matching passages instead.

- `backend/`: FastAPI app: ingestion, search, `/api/ask` (Gemini), health checks
- `frontend/`: the public React + TypeScript + Tailwind app (Ask, documents, About, Admin, landing page). Live demo with sample data: https://best-verie.github.io/fin-policies-assistant/
- `db/`: Postgres 16 with pgvector, run through Docker Compose (not used for storage yet)

## Prerequisites

- Python 3.12
- Node.js 22+
- Docker Desktop (for the database)
- Optional: a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) for written answers

## Setup

All commands are PowerShell, run from the project root.

### 1. Environment file

```powershell
Copy-Item .env.example .env
```

Open `.env` and set `GEMINI_API_KEY` if you have one. Change `GEMINI_MODEL` if you hit the free tier's limits (a Flash-Lite model usually has higher ones). `ANTHROPIC_API_KEY` is only used by the `/api/claude/ping` test endpoint.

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

In development, questions typed on the Ask page go to the backend through Vite's proxy. The example chips do too; only the "Prototype: Preview an answer state" buttons use sample data. The old status page is at http://localhost:5173/#/dev.

Set `VITE_USE_MOCK=true` to run the frontend on sample data without a backend. Production builds without `VITE_API_BASE` (like the GitHub Pages one) always use sample data.

## Tests

```powershell
cd backend
.\.venv\Scripts\python -m pytest
```

## API endpoints

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/api/health` | API is running |
| GET | `/api/health/db` | Postgres reachable and pgvector installed |
| GET | `/api/documents` | Documents ingested so far |
| POST | `/api/search` | `{"question", "top_k"}`: most similar passages |
| POST | `/api/ask` | `{"question", "language": "en"\|"fr"\|"rw"}`: answer with citations and warnings |
| POST | `/api/ask/simplify` | `{"text", "language"}`: rewrite an answer more simply (needs Gemini) |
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

## Phase 3: Answers with Gemini

`backend/app/answer.py`:

1. Searches the ingested chunks (top 6).
2. Sends them to Gemini as numbered passages, labelled CURRENT, OUTDATED or PROPOSAL, with rules: answer only from the passages, in the user's language, cite each claim as `[n]`, flag proposals and outdated sources, say when sources disagree, and give up when the passages don't answer.
3. Keeps only the passages the answer actually cites, renumbers them 1..n, and drops markers that point at nothing. An answer with no valid citation is returned as "no answer found".
4. Sets the warnings (`relies_on_proposal`, `relies_on_outdated`, `conflicting_sources`) from the documents' metadata and Gemini's disagreement flag.

`backend/app/gemini.py` is the only file that uses the Gemini SDK. Tests replace it with a fake, so `pytest` needs no key or network.

## Next

- Store chunks and vectors in Postgres/pgvector instead of `data/processed/`
- Host the backend so the live site can use real answers
