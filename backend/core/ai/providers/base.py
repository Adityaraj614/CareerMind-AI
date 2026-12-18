from abc import ABC, abstractmethod

from core.ai.types import LLMRequest, LLMResponse


class BaseLLMProvider(ABC):
    """Provider-independent contract that every LLM backend adapter must implement."""

    name: str = "base"

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if required credentials/configuration are available."""

    @abstractmethod
    def generate(self, request: LLMRequest) -> LLMResponse:
        """Execute a chat completion request and return a normalized LLMResponse."""
