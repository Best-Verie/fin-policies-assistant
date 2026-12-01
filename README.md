# Rwanda Financial Policy Assistant

A learning project: a multilingual (English, French, Kinyarwanda) RAG assistant that answers questions about Rwanda's financial policies with citations to official documents.

Full requirements: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)

## How it fits together

| Part | What | Where it runs |
| ---- | ---- | ------------- |
| `frontend/` | React 19 + TypeScript + Tailwind v4 | GitHub Pages |
| `backend/` | FastAPI (Python 3.12) | Render (free web service) |
| Database | Postgres + pgvector | Neon (free) |
| AI | Google Gemini: writes answers, and `gemini-embedding-001` makes the search vectors | Gemini API (free tier) |

Nothing is mocked: documents, answers, feedback and admin accounts all live in Postgres. Every setting comes from environment variables (see [.env.example](.env.example)).

## Set up locally

All commands are PowerShell, run from the project root.

### 1. Accounts and `.env`

1. **Neon:** create a free project at https://neon.tech and copy its connection string.
2. **Gemini:** create a free API key at https://aistudio.google.com/apikey.
3. Copy the example file and fill in `DATABASE_URL` and `GEMINI_API_KEY`:

```powershell
Copy-Item .env.example .env
```

### 2. Backend (http://localhost:8000)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

The tables are created automatically on start (`backend/app/migrations/`). API docs: http://localhost:8000/docs

### 3. First admin

There are no built-in accounts. Create the first admin yourself; the password is typed in, never stored in code:

```powershell
cd backend
.\.venv\Scripts\python -m app.cli create-admin --email you@example.org --name "Your Name"
```

Everyone else joins through an invite link that an admin creates on the **Admin → Users** page.

### 4. Frontend (http://localhost:5173)

```powershell
cd frontend
npm install
npm run dev
```

Vite forwards `/api` to the backend. Sign in at http://localhost:5173/#/admin and upload a PDF.

## Adding documents

- **From the site:** Admin → Documents → upload a PDF with its details. Processing (extract text, split into passages, embed with Gemini, store) runs in the background; the list shows each stage.
- **From the command line:** put a PDF next to a `<name>.meta.json` file (see [docs/examples/document.meta.example.json](docs/examples/document.meta.example.json)) and run:

```powershell
.\.venv\Scripts\python -m app.cli ingest ..\data\raw\my-doc.pdf
```

Scanned PDFs (no text layer) fail with an OCR message. Tables come out as plain text.

## How answers work

`backend/app/answer.py`:

1. Embeds the question and finds the 6 nearest passages in pgvector.
2. Sends them to Gemini as numbered passages labelled CURRENT, OUTDATED or PROPOSAL, with rules: answer only from the passages, in the reader's language, cite each claim as `[n]`, flag proposals and outdated sources, say when sources disagree, and give up when the passages don't answer.
3. Keeps only the passages the answer cites, renumbers them, and drops markers that point at nothing. An answer with no valid citation is shown as "no answer found".
4. Sets the warnings from document metadata and Gemini's disagreement flag.

If every Gemini writing model is busy, the reader gets the best matching passages instead of an error. `GEMINI_FALLBACK_MODELS` lists models to try when the main one is overloaded.

## Admin roles

| Role | Can |
| ---- | --- |
| Admin | Everything, including managing the team and deleting documents |
| Editor | Upload documents |
| Reviewer | See all documents and their processing status |

Passwords are hashed with scrypt. Login tokens are random, stored only as SHA-256 hashes, and expire after `SESSION_DAYS`. Repeated wrong passwords for one email are throttled. Admins can't change or remove their own account, and the last active admin can't be removed.

## Tests

```powershell
cd backend
.\.venv\Scripts\python -m pytest
```

Gemini is faked in tests, so no key or network is needed. The database tests in `tests/test_db_integration.py` run only when `TEST_DATABASE_URL` is set; point it at a separate Neon branch, not your real database.

## Deploy

**Backend on Render.** In Render choose **New → Blueprint** and pick this repository; [render.yaml](render.yaml) describes the service. Fill in when asked:

- `DATABASE_URL`: the Neon connection string
- `GEMINI_API_KEY`: your Gemini key
- `FRONTEND_ORIGINS`: `https://<your-github-user>.github.io`

The free plan sleeps after 15 minutes without traffic, so the first request after a pause takes about a minute.

**Frontend on GitHub Pages.** [.github/workflows/deploy-frontend.yml](.github/workflows/deploy-frontend.yml) builds and publishes on every push to `main`. Set the repository variable `API_BASE_URL` (Settings → Secrets and variables → Actions → Variables) to the Render URL, e.g. `https://fin-policies-api.onrender.com`.

## API endpoints

| Method | Path | Who |
| ------ | ---- | --- |
| GET | `/api/health`, `/api/health/db` | anyone |
| GET | `/api/documents`, `/api/documents/{id}` | anyone |
| POST | `/api/search`, `/api/ask`, `/api/ask/simplify` | anyone |
| POST | `/api/feedback` | anyone |
| POST | `/api/auth/login`, `/api/auth/logout`, `/api/auth/accept-invite` | anyone / signed in |
| GET | `/api/auth/me`, `/api/auth/invite/{token}` | signed in / anyone |
| GET, POST, DELETE | `/api/admin/documents` | reviewer+ (list), editor+ (upload), admin (delete) |
| GET, POST, PATCH, DELETE | `/api/admin/users` | admin |
