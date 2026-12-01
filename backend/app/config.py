from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# .env lives at the project root, one level above backend/. On a host such as
# Render the same names come from real environment variables instead.
ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")

    # Postgres with pgvector, e.g. a Neon connection string. Required.
    database_url: str = ""

    # Google Gemini: writes answers and turns text into search vectors.
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.6-flash"
    # Comma-separated. Tried in order when a model is overloaded (503) or
    # rate-limited (429), which happens often on the free tier.
    gemini_fallback_models: str = "gemini-3.5-flash-lite"
    embedding_model: str = "gemini-embedding-001"
    # Must match the vector(...) size in migrations/001_init.sql.
    embedding_dim: int = 768
    answer_top_k: int = 6

    # Optional: only the /api/claude/ping test endpoint uses it.
    anthropic_api_key: str = ""
    claude_model: str = "claude-opus-5-5"

    # Comma-separated origins allowed to call the API from a browser.
    frontend_origins: str = "http://localhost:5173"

    session_days: int = 7
    invite_days: int = 7
    max_upload_mb: int = 25

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.frontend_origins.split(",") if o.strip()]


settings = Settings()
