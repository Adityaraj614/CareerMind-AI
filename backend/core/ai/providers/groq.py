import logging
from typing import Any

from openai import APIConnectionError, APITimeoutError, OpenAI, OpenAIError, RateLimitError

from core.ai.exceptions import LLMProviderError
from core.ai.providers.base import BaseLLMProvider
from core.ai.types import LLMRequest, LLMResponse
from core.config import settings

logger = logging.getLogger("careermind.core.providers.groq")


class GroqProvider(BaseLLMProvider):
    """Groq LLM provider using the OpenAI-compatible Groq API endpoint."""

    name = "groq"

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        default_model: str | None = None,
        fallback_model: str | None = None,
        timeout: float | None = None,
        default_max_tokens: int | None = None,
        client: Any = None,
    ):
        self.api_key = (api_key if api_key is not None else settings.groq_api_key).strip()
        self.base_url = base_url or settings.groq_base_url
        self.default_model = default_model or settings.ai_model
        self.fallback_model = (fallback_model if fallback_model is not None else settings.ai_fallback_model).strip()
        self.timeout = timeout if timeout is not None else settings.ai_timeout_seconds
        self.default_max_tokens = default_max_tokens if default_max_tokens is not None else settings.ai_max_tokens
        self._client = client

    def is_configured(self) -> bool:
        return bool(self._client is not None or self.api_key)

    def _get_client(self):
        if self._client is not None:
            return self._client
        if not self.api_key:
            raise LLMProviderError("GROQ_API_KEY is not configured.")
        self._client = OpenAI(
            api_key=self.api_key,
            base_url=self.base_url,
            timeout=self.timeout,
            max_retries=2,
        )
        return self._client

    def generate(self, request: LLMRequest) -> LLMResponse:
        client = self._get_client()
        primary_model = request.model or self.default_model
        models_to_try = [primary_model]
        if self.fallback_model and self.fallback_model != primary_model:
            models_to_try.append(self.fallback_model)

        serialized_messages = [msg.to_dict() for msg in request.messages]
        max_tokens = request.max_tokens or self.default_max_tokens
        last_exc: Exception | None = None

        for model_name in models_to_try:
            kwargs: dict[str, Any] = {
                "model": model_name,
                "messages": serialized_messages,
                "temperature": request.temperature,
                "max_tokens": max_tokens,
            }
            if request.json_mode:
                kwargs["response_format"] = {"type": "json_object"}

            try:
                response = client.chat.completions.create(**kwargs)
                content = response.choices[0].message.content or ""
                if not content.strip():
                    raise LLMProviderError("LLM returned an empty response.")
                return LLMResponse(content=content, provider=self.name, model=model_name)
            except (APITimeoutError, APIConnectionError, RateLimitError) as exc:
                logger.warning("Groq call failed on model=%s: %s", model_name, exc)
                last_exc = exc
            except OpenAIError as exc:
                if request.json_mode and "response_format" in str(exc).lower():
                    try:
                        kwargs.pop("response_format", None)
                        response = client.chat.completions.create(**kwargs)
                        content = response.choices[0].message.content or ""
                        if content.strip():
                            return LLMResponse(content=content, provider=self.name, model=model_name)
                    except OpenAIError as retry_exc:
                        last_exc = retry_exc
                else:
                    logger.warning("Groq API error on model=%s: %s", model_name, exc)
                    last_exc = exc

        raise LLMProviderError("Unable to complete LLM request.") from last_exc
