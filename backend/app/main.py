import anthropic
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .config import settings
from .db import check_database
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
