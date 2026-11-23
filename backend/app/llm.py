import anthropic

from .config import settings

_client: anthropic.AsyncAnthropic | None = None


class ClaudeNotConfigured(Exception):
    pass


class ClaudeRefused(Exception):
    pass


def get_client() -> anthropic.AsyncAnthropic:
    global _client
    if not settings.anthropic_api_key:
        raise ClaudeNotConfigured("ANTHROPIC_API_KEY is not set in .env")
    if _client is None:
        _client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    return _client


async def ask_claude(message: str) -> dict:
    """Send one message to Claude and return the text reply.

    Phase 1 smoke test only. The grounded RAG prompt comes in Phase 3.
    """
    client = get_client()
    response = await client.beta.messages.create(
        model=settings.claude_model,
        max_tokens=2048,
        output_config={"effort": "low"},
        # If a safety classifier declines, the API retries on a fallback model.
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        messages=[{"role": "user", "content": message}],
    )

    if response.stop_reason == "refusal":
        raise ClaudeRefused("Claude declined to answer this request.")

    reply = "".join(block.text for block in response.content if block.type == "text")
    return {
        "reply": reply,
        "model": response.model,
        "stop_reason": response.stop_reason,
        "input_tokens": response.usage.input_tokens,
        "output_tokens": response.usage.output_tokens,
    }
