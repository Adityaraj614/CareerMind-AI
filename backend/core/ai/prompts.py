from dataclasses import dataclass

from core.ai.types import LLMMessage


@dataclass(frozen=True)
class PromptTemplate:
    """Reusable prompt template with safe named formatting."""

    name: str
    user_template: str
    system_prompt: str | None = None

    def render_user(self, **kwargs) -> str:
        return self.user_template.format(**kwargs)

    def build_messages(
        self,
        history: list[LLMMessage] | None = None,
        **kwargs,
    ) -> list[LLMMessage]:
        messages: list[LLMMessage] = []
        if self.system_prompt:
            messages.append(LLMMessage(role="system", content=self.system_prompt))
        if history:
            messages.extend(history)
        messages.append(LLMMessage(role="user", content=self.render_user(**kwargs)))
        return messages


def format_chat_history(
    chat_history: list[dict] | None,
    max_turns: int = 6,
    max_chars_per_message: int = 800,
) -> list[LLMMessage]:
    """Sanitize and bound recent chat history turns into normalized LLMMessage objects."""
    if not chat_history:
        return []

    max_messages = max_turns * 2
    recent = chat_history[-max_messages:]
    formatted: list[LLMMessage] = []

    for msg in recent:
        if not isinstance(msg, dict):
            continue
        role = msg.get("role")
        content = str(msg.get("content") or "").strip()
        if role not in {"user", "assistant"} or not content:
            continue
        if len(content) > max_chars_per_message:
            content = content[:max_chars_per_message].rstrip() + "..."
        formatted.append(LLMMessage(role=role, content=content))

    return formatted
