import logging
from typing import Callable

from core.ai.exceptions import LLMProviderError, ProviderNotConfiguredError
from core.ai.providers.base import BaseLLMProvider
from core.ai.providers.groq import GroqProvider
from core.ai.providers.nvidia import NVIDIAProvider
from core.ai.types import AITaskConfig, LLMMessage, LLMRequest, LLMResponse
from core.config import settings

logger = logging.getLogger("careermind.core.ai_client")

ProviderFactory = Callable[[], BaseLLMProvider]


class AIClient:
    """
    Shared provider-independent AI client.

    Features interact with AIClient using LLMRequest / AITaskConfig without importing
    provider SDKs or hardcoding model choices.
    """

    def __init__(
        self,
        default_provider: str | None = None,
        fallback_providers: list[str] | None = None,
        providers: dict[str, BaseLLMProvider] | None = None,
    ):
        self.default_provider = (default_provider or settings.ai_provider or "groq").strip().lower()
        self.fallback_providers = [p.strip().lower() for p in (fallback_providers or []) if p.strip()]
        self._providers: dict[str, BaseLLMProvider] = dict(providers or {})
        self._factories: dict[str, ProviderFactory] = {
            "groq": GroqProvider,
            "nvidia": NVIDIAProvider,
        }

    def register_provider(self, name: str, provider: BaseLLMProvider) -> None:
        """Register an initialized LLM provider adapter instance."""
        self._providers[name.strip().lower()] = provider

    def register_factory(self, name: str, factory: ProviderFactory) -> None:
        """Register a lazy provider factory for future providers (e.g., gemini, ollama)."""
        self._factories[name.strip().lower()] = factory

    def get_provider(self, name: str | None = None) -> BaseLLMProvider:
        target = (name or self.default_provider).strip().lower()
        if target in self._providers:
            return self._providers[target]
        if target in self._factories:
            instance = self._factories[target]()
            self._providers[target] = instance
            return instance
        raise ProviderNotConfiguredError(f"AI provider '{target}' is not configured or registered.")

    def is_configured(self, provider_name: str | None = None) -> bool:
        try:
            return self.get_provider(provider_name).is_configured()
        except ProviderNotConfiguredError:
            return False

    def generate(self, request: LLMRequest) -> LLMResponse:
        """Execute a generation request with optional fallback provider chain."""
        primary_name = (request.provider or self.default_provider).strip().lower()
        candidate_names = [primary_name]
        for fallback in self.fallback_providers:
            if fallback not in candidate_names:
                candidate_names.append(fallback)

        last_exc: Exception | None = None
        for provider_name in candidate_names:
            try:
                provider = self.get_provider(provider_name)
                return provider.generate(request)
            except ProviderNotConfiguredError as exc:
                if provider_name == primary_name and not self.fallback_providers:
                    raise
                logger.warning("Skipping unconfigured provider=%s: %s", provider_name, exc)
                last_exc = exc
            except LLMProviderError as exc:
                logger.warning("Provider=%s failed: %s", provider_name, exc)
                last_exc = exc

        if isinstance(last_exc, LLMProviderError):
            raise last_exc
        raise LLMProviderError("Unable to complete AI request.") from last_exc

    def generate_text(
        self,
        messages: list[LLMMessage],
        task_config: AITaskConfig | None = None,
    ) -> str:
        """Convenience helper for feature services passing normalized messages and task config."""
        cfg = task_config or AITaskConfig()
        request = LLMRequest(
            messages=messages,
            temperature=cfg.temperature,
            max_tokens=cfg.max_tokens,
            json_mode=cfg.json_mode,
            model=cfg.model,
            provider=cfg.provider,
        )
        return self.generate(request).content


_default_ai_client: AIClient | None = None


def get_ai_client() -> AIClient:
    global _default_ai_client
    if _default_ai_client is None:
        _default_ai_client = AIClient()
    return _default_ai_client


def set_ai_client(client: AIClient | None) -> None:
    global _default_ai_client
    _default_ai_client = client
