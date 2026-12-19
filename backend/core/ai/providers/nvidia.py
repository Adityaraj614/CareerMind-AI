import logging
import re
from typing import Any

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    OpenAI,
    OpenAIError,
    PermissionDeniedError,
    RateLimitError,
)

from core.ai.exceptions import LLMProviderError
from core.ai.providers.base import BaseLLMProvider
from core.ai.types import LLMRequest, LLMResponse
from core.config import settings

logger = logging.getLogger("careermind.core.providers.nvidia")

_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)
_UNCLOSED_THINK_RE = re.compile(r"<think>.*$", re.DOTALL | re.IGNORECASE)


def _coerce_message_text(raw_content: Any) -> str | None:
    """Normalize string or content-block list responses into plain text."""
    if isinstance(raw_content, str):
        return raw_content
    if isinstance(raw_content, (list, tuple)):
        parts: list[str] = []
        for item in raw_content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict):
                text_val = item.get("text")
                if isinstance(text_val, str):
                    parts.append(text_val)
            else:
                text_val = getattr(item, "text", None)
                if isinstance(text_val, str):
                    parts.append(text_val)
        return "\n".join(parts) if parts else None
    return None


def _extract_clean_content(response: Any) -> str:
    """Safely extract text content from an OpenAI-compatible completion response."""
    try:
        choices = response.choices
        if not choices:
            raise LLMProviderError("NVIDIA API returned no completion choices.")
        choice = choices[0]
        message = choice.message
        raw_content = getattr(message, "content", None)
        finish_reason = getattr(choice, "finish_reason", None)
    except LLMProviderError:
        raise
    except (AttributeError, IndexError, TypeError) as exc:
        raise LLMProviderError("Unexpected response structure from NVIDIA API.") from exc

    text_content = _coerce_message_text(raw_content)
    if text_content is None:
        if finish_reason == "length":
            raise LLMProviderError("NVIDIA model exhausted output tokens before producing a response.")
        raise LLMProviderError("NVIDIA API returned an empty or non-text response.")

    cleaned = _THINK_BLOCK_RE.sub("", text_content)
    cleaned = _UNCLOSED_THINK_RE.sub("", cleaned).strip()
    if not cleaned:
        if finish_reason == "length":
            raise LLMProviderError("NVIDIA model exhausted output tokens while reasoning.")
        raise LLMProviderError("NVIDIA API returned an empty response.")
    return cleaned


class NVIDIAProvider(BaseLLMProvider):
    """NVIDIA NIM / Integrate API provider using the OpenAI-compatible Chat Completions endpoint."""

    name = "nvidia"

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        default_model: str | None = None,
        timeout: float | None = None,
        default_max_tokens: int | None = None,
        client: Any = None,
    ):
        self.api_key = (api_key if api_key is not None else settings.nvidia_api_key).strip()
        self.base_url = (base_url or settings.nvidia_base_url).strip().rstrip("/")
        self.default_model = (
            default_model
            or settings.nvidia_model
            or settings.ai_model
        ).strip()
        self.timeout = timeout if timeout is not None else settings.ai_timeout_seconds
        self.default_max_tokens = default_max_tokens if default_max_tokens is not None else settings.ai_max_tokens
        self._client = client

    def is_configured(self) -> bool:
        return bool(self._client is not None or self.api_key)

    def _get_client(self):
        if self._client is not None:
            return self._client
        if not self.api_key:
            raise LLMProviderError("NVIDIA_API_KEY is not configured.")
        if not self.base_url:
            raise LLMProviderError("NVIDIA_BASE_URL is not configured.")
        self._client = OpenAI(
            api_key=self.api_key,
            base_url=self.base_url,
            timeout=self.timeout,
            max_retries=2,
        )
        return self._client

    def _call_completion(self, client: Any, kwargs: dict[str, Any]) -> Any:
        return client.chat.completions.create(**kwargs)

    def generate(self, request: LLMRequest) -> LLMResponse:
        client = self._get_client()
        model_name = (request.model or self.default_model).strip()
        if not model_name:
            raise LLMProviderError("NVIDIA_MODEL is not configured.")

        serialized_messages = [msg.to_dict() for msg in request.messages]
        max_tokens = request.max_tokens or self.default_max_tokens

        kwargs: dict[str, Any] = {
            "model": model_name,
            "messages": serialized_messages,
            "temperature": request.temperature,
            "max_tokens": max_tokens,
        }
        if request.json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        try:
            response = self._call_completion(client, kwargs)
            content = _extract_clean_content(response)
            return LLMResponse(content=content, provider=self.name, model=model_name)
        except (AuthenticationError, PermissionDeniedError) as exc:
            logger.warning("NVIDIA API authentication failed for model=%s", model_name)
            raise LLMProviderError("NVIDIA API authentication failed. Please verify NVIDIA_API_KEY.") from exc
        except RateLimitError as exc:
            logger.warning("NVIDIA API rate limit exceeded for model=%s", model_name)
            raise LLMProviderError("NVIDIA API rate limit exceeded. Please try again later.") from exc
        except APITimeoutError as exc:
            logger.warning("NVIDIA API request timed out for model=%s (timeout=%ss)", model_name, self.timeout)
            raise LLMProviderError("NVIDIA API request timed out.") from exc
        except APIConnectionError as exc:
            logger.warning("NVIDIA API connection error for model=%s", model_name)
            raise LLMProviderError("Unable to connect to NVIDIA API.") from exc
        except BadRequestError as exc:
            if request.json_mode:
                logger.info("Retrying NVIDIA request on model=%s without response_format.", model_name)
                try:
                    kwargs.pop("response_format", None)
                    response = self._call_completion(client, kwargs)
                    content = _extract_clean_content(response)
                    return LLMResponse(content=content, provider=self.name, model=model_name)
                except OpenAIError as retry_exc:
                    logger.warning("NVIDIA retry without response_format failed for model=%s", model_name)
                    raise LLMProviderError("NVIDIA API request failed.") from retry_exc
            logger.warning("NVIDIA API bad request for model=%s (status=%s)", model_name, getattr(exc, "status_code", "400"))
            raise LLMProviderError("NVIDIA API rejected the request parameters.") from exc
        except APIStatusError as exc:
            status_code = getattr(exc, "status_code", None)
            if request.json_mode and (status_code in {400, 422} or "response_format" in str(exc).lower()):
                try:
                    kwargs.pop("response_format", None)
                    response = self._call_completion(client, kwargs)
                    content = _extract_clean_content(response)
                    return LLMResponse(content=content, provider=self.name, model=model_name)
                except OpenAIError as retry_exc:
                    raise LLMProviderError("NVIDIA API request failed.") from retry_exc
            logger.warning("NVIDIA API returned error status=%s for model=%s", status_code, model_name)
            raise LLMProviderError("NVIDIA API request failed.") from exc
        except OpenAIError as exc:
            logger.warning("NVIDIA API client error for model=%s", model_name)
            raise LLMProviderError("NVIDIA API request failed.") from exc
