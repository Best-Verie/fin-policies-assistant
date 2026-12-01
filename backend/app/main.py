import logging
import tempfile
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Literal

import anthropic
from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr, Field, ValidationError

from . import answer as answers
from . import auth, documents, users
from .config import settings
from .db import DatabaseNotConfigured, check_database, migrate
from .gemini import GeminiError, GeminiNotConfigured, GeminiRateLimited
from .ingestion.models import DocumentMetadata, Language, LegalStatus
from .llm import ClaudeNotConfigured, ClaudeRefused, ask_claude

log = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.database_url:
        applied = migrate()
        if applied:
            log.info("Applied migrations: %s", ", ".join(applied))
    else:
        log.warning("DATABASE_URL is not set: database endpoints will return 503")
    yield


app = FastAPI(title="Rwanda Financial Policy Assistant API", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(DatabaseNotConfigured)
async def _no_database(_: Request, exc: DatabaseNotConfigured) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(GeminiNotConfigured)
async def _no_gemini(_: Request, exc: GeminiNotConfigured) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(GeminiRateLimited)
async def _gemini_busy(_: Request, exc: GeminiRateLimited) -> JSONResponse:
    return JSONResponse(status_code=429, content={"detail": str(exc)})


@app.exception_handler(GeminiError)
async def _gemini_error(_: Request, exc: GeminiError) -> JSONResponse:
    return JSONResponse(status_code=502, content={"detail": str(exc)})


# --- Health ------------------------------------------------------------------


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/health/db")
def health_db() -> dict:
    try:
        info = check_database()
    except DatabaseNotConfigured:
        raise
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


# --- Public: documents, search, answers, feedback -----------------------------
# Plain "def" routes: they do blocking database and API calls, so FastAPI runs
# them in a worker thread instead of blocking the server.


@app.get("/api/documents")
def list_documents() -> list[dict]:
    """Documents that finished processing and can be cited."""
    return documents.list_documents()


@app.get("/api/documents/{slug}")
def get_document(slug: str) -> dict:
    doc = documents.get_document(slug)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


class SearchRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    top_k: int = Field(default=5, ge=1, le=20)


@app.post("/api/search")
def search_documents(body: SearchRequest) -> dict:
    return {"question": body.question, "results": documents.search(body.question, top_k=body.top_k)}


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    language: answers.Lang = "en"


@app.post("/api/ask", response_model=answers.Answer)
def ask(body: AskRequest) -> answers.Answer:
    """Search the documents and return a short answer with citations."""
    return answers.answer_question(body.question, body.language)


class SimplifyRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: answers.Lang = "en"


@app.post("/api/ask/simplify")
def simplify_answer(body: SimplifyRequest) -> dict:
    return {"text": answers.simplify(body.text, body.language)}


class FeedbackRequest(BaseModel):
    kind: Literal["helpful", "not_helpful", "report"]
    reason: Literal["wrong", "outdated", "unsupported"] | None = None
    question: str = Field(min_length=1, max_length=1000)
    answer_text: str = Field(max_length=4000)
    language: answers.Lang = "en"


@app.post("/api/feedback", status_code=204)
def send_feedback(body: FeedbackRequest) -> None:
    if body.kind == "report" and not body.reason:
        raise HTTPException(status_code=422, detail="A report needs a reason")
    users.save_feedback(body.kind, body.reason, body.question, body.answer_text, body.language)


# --- Auth ----------------------------------------------------------------------


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


@app.post("/api/auth/login")
def login(body: LoginRequest) -> dict:
    try:
        result = auth.login(body.email, body.password)
    except auth.LoginThrottled as exc:
        raise HTTPException(status_code=429, detail=str(exc))
    if not result:
        raise HTTPException(status_code=401, detail="Wrong email or password")
    token, user = result
    return {"token": token, "user": user}


@app.post("/api/auth/logout", status_code=204)
def logout(token: str = Depends(auth.bearer_token)) -> None:
    auth.logout(token)


@app.get("/api/auth/me")
def me(user: dict = Depends(auth.current_user)) -> dict:
    return user


@app.get("/api/auth/invite/{token}")
def invite_details(token: str) -> dict:
    details = auth.invite_details(token)
    if not details:
        raise HTTPException(status_code=404, detail="This invite link is invalid or has expired")
    return details


class AcceptInviteRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str = Field(min_length=1, max_length=200)


@app.post("/api/auth/accept-invite")
def accept_invite(body: AcceptInviteRequest) -> dict:
    try:
        result = auth.accept_invite(body.token, body.password)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if not result:
        raise HTTPException(status_code=404, detail="This invite link is invalid or has expired")
    token, user = result
    return {"token": token, "user": user}


# --- Admin: documents ------------------------------------------------------------


@app.get("/api/admin/documents")
def admin_documents(_: dict = Depends(auth.require_roles("admin", "editor", "reviewer"))) -> list[dict]:
    """Every document, including ones still processing or failed."""
    return documents.list_documents(admin=True)


def _optional_date(value: str | None) -> date | None:
    return date.fromisoformat(value) if value else None


@app.post("/api/admin/documents", status_code=202)
async def upload_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(..., min_length=3, max_length=300),
    institution: str = Form(..., min_length=2, max_length=40),
    legal_status: LegalStatus = Form(...),
    publication_date: str | None = Form(None),
    effective_date: str | None = Form(None),
    version: str | None = Form(None),
    original_languages: list[Language] = Form([]),
    source_url: str | None = Form(None),
    is_current: bool = Form(True),
    superseded_by: str | None = Form(None),
    user: dict = Depends(auth.require_roles("admin", "editor")),
) -> dict:
    name = file.filename or "document.pdf"
    if not name.lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Only PDF files can be uploaded")

    try:
        meta = DocumentMetadata(
            title=title.strip(),
            institution=institution.strip(),
            legal_status=legal_status,
            publication_date=_optional_date(publication_date),
            effective_date=_optional_date(effective_date),
            version=version or None,
            original_languages=[lang for lang in original_languages if lang != Language.UNKNOWN],
            source_url=source_url or None,
            is_current=is_current,
        )
    except (ValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid document details: {exc}")

    limit = settings.max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail=f"The PDF is larger than {settings.max_upload_mb} MB")
    if not data.startswith(b"%PDF"):
        raise HTTPException(status_code=415, detail="That file is not a PDF")

    try:
        created = documents.create_document(meta, name, superseded_by or None, user["id"])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp.write(data)
    background.add_task(documents.process_document, created["db_id"], Path(tmp.name), meta)
    return {"id": created["id"], "status": "uploaded"}


@app.delete("/api/admin/documents/{slug}", status_code=204)
def delete_document(slug: str, _: dict = Depends(auth.require_roles("admin"))) -> None:
    if not documents.delete_document(slug):
        raise HTTPException(status_code=404, detail="Document not found")


# --- Admin: team -----------------------------------------------------------------

admin_only = auth.require_roles("admin")


def _team_errors(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except users.TeamRuleError as exc:
        raise HTTPException(status_code=409, detail=str(exc))


@app.get("/api/admin/users")
def team(_: dict = Depends(admin_only)) -> list[dict]:
    return users.list_users()


class InviteRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    role: Literal["admin", "editor", "reviewer"]
    review_languages: list[Literal["rw", "fr", "en"]] = []


@app.post("/api/admin/users", status_code=201)
def invite(body: InviteRequest, user: dict = Depends(admin_only)) -> dict:
    created, token = _team_errors(users.invite_user, body.name, body.email, body.role, body.review_languages, user["id"])
    return {"user": created, "invite_token": token}


@app.post("/api/admin/users/{user_id}/invite")
def resend_invite(user_id: int, user: dict = Depends(admin_only)) -> dict:
    return {"invite_token": _team_errors(users.resend_invite, user_id, user["id"])}


class UpdateUserRequest(BaseModel):
    role: Literal["admin", "editor", "reviewer"] | None = None
    status: Literal["active", "deactivated"] | None = None


@app.patch("/api/admin/users/{user_id}")
def update_user(user_id: int, body: UpdateUserRequest, user: dict = Depends(admin_only)) -> dict:
    return _team_errors(users.update_user, user_id, user["id"], role=body.role, status=body.status)


@app.delete("/api/admin/users/{user_id}", status_code=204)
def remove_user(user_id: int, user: dict = Depends(admin_only)) -> None:
    _team_errors(users.remove_user, user_id, user["id"])
