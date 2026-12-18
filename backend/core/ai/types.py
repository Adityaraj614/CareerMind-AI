from dataclasses import dataclass, field


@dataclass(frozen=True)
class LLMMessage:
    """Normalized chat message passed across provider boundaries."""

    role: str
    content: str

    def to_dict(self) -> dict[str, str]:
        return {"role": self.role, "content": self.content}


@dataclass(frozen=True)
class LLMRequest:
    """Provider-independent generation request."""

    messages: list[LLMMessage]
    temperature: float = 0.3
    max_tokens: int | None = None
    json_mode: bool = False
    model: str | None = None
    provider: str | None = None


@dataclass(frozen=True)
class LLMResponse:
    """Normalized response returned by any LLM provider."""

    content: str
    provider: str
    model: str
    metadata: dict = field(default_factory=dict)


@dataclass(frozen=True)
class AITaskConfig:
    """Per-task generation defaults reusable across features without hardcoding provider SDKs."""

    temperature: float = 0.3
    max_tokens: int | None = None
    json_mode: bool = False
    provider: str | None = None
    model: str | None = None
