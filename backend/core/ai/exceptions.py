class AIError(RuntimeError):
    """Base exception for shared AI infrastructure failures."""


class LLMProviderError(AIError):
    """Raised when the configured LLM provider is unavailable or fails."""


class ProviderNotConfiguredError(LLMProviderError):
    """Raised when a requested provider name is unknown or not yet enabled."""


class EmbeddingError(AIError):
    """Raised when embedding initialization or encoding fails."""


class ResponseParseError(ValueError):
    """Raised when structured LLM output cannot be parsed."""
