from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# .env lives at the project root, one level above backend/
ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")

    anthropic_api_key: str = ""
    claude_model: str = "claude-opus-5-5"

    # Google Gemini writes the answers. Without a key, /api/ask returns the
    # best matching passages instead of a written answer.
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.6-flash"
    # Comma-separated. Tried in order when a model is overloaded (503) or
    # rate-limited (429), which happens often on the free tier.
    gemini_fallback_models: str = "gemini-3.5-flash-lite"
    answer_top_k: int = 6

    database_url: str = "postgresql://finpol:finpol_dev_password@localhost:5433/finpol"

    embedding_model: str = "intfloat/multilingual-e5-base"
    embedding_dim: int = 768

    frontend_origin: str = "http://localhost:5173"


settings = Settings()
