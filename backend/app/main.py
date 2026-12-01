import anthropic
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import answer as answers
from .config import settings
from .db import check_database
from .gemini import GeminiError, GeminiNotConfigured, GeminiRateLimited
from .ingestion import pipeline
from .ingestion.models import EmbeddedChunk
from .llm import ClaudeNotConfigured, ClaudeRefused, ask_claude

app = FastAPI(title="Rwanda Financial Policy Assistant API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/health/db")
def health_db() -> dict:
    try:
        info = check_database()
    except Exception as exc:  # report any connection problem as "unavailable"
        raise HTTPException(status_code=503, detail=f"Database unavailable: {exc}")
    if info["pgvector"] is None:
        raise HTTPException(status_code=503, detail="pgvector extension is not installed")
    return {"status": "ok", **info}


class PingRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


@app.post("/api/claude/ping")
async def claude_ping(body: PingRequest) -> dict:
    try:
        return await ask_claude(body.message)
    except ClaudeNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ClaudeRefused as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except anthropic.AuthenticationError:
        raise HTTPException(status_code=502, detail="Anthropic rejected the API key")
    except anthropic.RateLimitError:
        raise HTTPException(status_code=429, detail="Anthropic rate limit hit, try again shortly")
    except anthropic.APIStatusError as exc:
        raise HTTPException(status_code=502, detail=f"Anthropic API error ({exc.status_code})")
    except anthropic.APIConnectionError:
        raise HTTPException(status_code=503, detail="Could not reach the Anthropic API")


@app.get("/api/documents")
def list_documents() -> list[dict]:
    """Documents ingested so far (from data/processed/ until the database is ready)."""
    return [
        {
            "source_file": doc.source_file,
            "title": doc.metadata.title,
            "institution": doc.metadata.institution,
            "legal_status": doc.metadata.legal_status.value,
            "page_count": doc.page_count,
            "chunks": len(doc.chunks),
            "searchable": any(isinstance(c, EmbeddedChunk) for c in doc.chunks),
        }
        for doc in pipeline.load_results()
    ]


class SearchRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    top_k: int = Field(default=5, ge=1, le=20)


# Plain "def" (not async): embedding is CPU work, so FastAPI runs it in a
# worker thread instead of blocking the server. The first call loads the model.
@app.post("/api/search")
def search_documents(body: SearchRequest) -> dict:
    hits = pipeline.search(body.question, top_k=body.top_k)
    return {"question": body.question, "results": hits}


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    language: answers.Lang = "en"


@app.post("/api/ask", response_model=answers.Answer)
def ask(body: AskRequest) -> answers.Answer:
    """Search the documents and return a short answer with citations."""
    try:
        return answers.answer_question(body.question, body.language)
    except GeminiRateLimited as exc:
        raise HTTPException(status_code=429, detail=str(exc))
    except GeminiError as exc:
        raise HTTPException(status_code=502, detail=str(exc))


class SimplifyRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: answers.Lang = "en"


@app.post("/api/ask/simplify")
def simplify_answer(body: SimplifyRequest) -> dict:
    try:
        return {"text": answers.simplify(body.text, body.language)}
    except GeminiNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except GeminiRateLimited as exc:
        raise HTTPException(status_code=429, detail=str(exc))
    except GeminiError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
