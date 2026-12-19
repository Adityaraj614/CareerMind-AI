import json
import logging
from types import SimpleNamespace

import httpx
from openai import (
    APIConnectionError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    OpenAI,
    RateLimitError,
)
import pytest

from core.ai.client import AIClient
from core.ai.exceptions import LLMProviderError
from core.ai.providers.nvidia import NVIDIAProvider
from core.ai.types import AITaskConfig, LLMMessage, LLMRequest
from core.config import load_settings


def _make_httpx_request() -> httpx.Request:
    return httpx.Request("POST", "https://integrate.api.nvidia.com/v1/chat/completions")


def _make_httpx_response(status_code: int, payload: dict | None = None) -> httpx.Response:
    return httpx.Response(
        status_code=status_code,
        request=_make_httpx_request(),
        content=json.dumps(payload or {"error": {"message": "error"}}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )


def test_nvidia_provider_initialization_and_lazy_client(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "nvidia")
    monkeypatch.setenv("NVIDIA_API_KEY", "")
    monkeypatch.setenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
    monkeypatch.setenv("NVIDIA_MODEL", "nvidia/nemotron-3-ultra-550b-a55b")
    monkeypatch.delenv("AI_MODEL", raising=False)

    cfg = load_settings()
    assert cfg.ai_provider == "nvidia"
    assert cfg.ai_model == "nvidia/nemotron-3-ultra-550b-a55b"
    assert cfg.nvidia_model == "nvidia/nemotron-3-ultra-550b-a55b"

    # Initialization does not fail when API key is missing until a request is made
    provider = NVIDIAProvider(
        api_key=cfg.nvidia_api_key,
        base_url=cfg.nvidia_base_url,
        default_model=cfg.nvidia_model,
    )
    assert provider.is_configured() is False
    assert provider._client is None

    with pytest.raises(LLMProviderError, match="NVIDIA_API_KEY"):
        provider.generate(LLMRequest(messages=[LLMMessage(role="user", content="hello")]))


def test_nvidia_model_and_ai_model_consistency(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "nvidia")
    monkeypatch.setenv("AI_MODEL", "nvidia/nemotron-3-ultra-550b-a55b")
    monkeypatch.delenv("NVIDIA_MODEL", raising=False)
    cfg = load_settings()
    assert cfg.ai_model == "nvidia/nemotron-3-ultra-550b-a55b"
    assert cfg.nvidia_model == "nvidia/nemotron-3-ultra-550b-a55b"

    monkeypatch.delenv("AI_MODEL", raising=False)
    monkeypatch.setenv("NVIDIA_MODEL", "nvidia/nemotron-custom")
    cfg2 = load_settings()
    assert cfg2.ai_model == "nvidia/nemotron-custom"
    assert cfg2.nvidia_model == "nvidia/nemotron-custom"


def test_nvidia_auth_header_base_url_and_secret_redaction(caplog):
    captured_headers = {}
    captured_urls = []
    secret_key = "nvapi-unit-test-secret-value"

    def handler(request: httpx.Request) -> httpx.Response:
        captured_urls.append(str(request.url))
        captured_headers.update(dict(request.headers))
        body = json.loads(request.content.decode("utf-8"))
        assert body["model"] == "nvidia/nemotron-3-ultra-550b-a55b"
        assert body["max_tokens"] == 4096
        assert body["temperature"] == 0.3
        assert body["messages"] == [
            {"role": "system", "content": "Ground answers in context."},
            {"role": "user", "content": "Summarize gradient descent."},
        ]
        return httpx.Response(
            status_code=200,
            json={
                "id": "chatcmpl-test",
                "object": "chat.completions",
                "choices": [
                    {
                        "index": 0,
                        "message": {
                            "role": "assistant",
                            "content": "<think>internal reasoning</think>\nGradient descent minimizes loss.",
                        },
                        "finish_reason": "stop",
                    }
                ],
            },
        )

    http_client = httpx.Client(transport=httpx.MockTransport(handler))
    sdk_client = OpenAI(
        api_key=secret_key,
        base_url="https://integrate.api.nvidia.com/v1",
        timeout=120.0,
        http_client=http_client,
    )
    provider = NVIDIAProvider(
        api_key=secret_key,
        base_url="https://integrate.api.nvidia.com/v1",
        default_model="nvidia/nemotron-3-ultra-550b-a55b",
        timeout=120.0,
        default_max_tokens=4096,
        client=sdk_client,
    )

    with caplog.at_level(logging.DEBUG):
        resp = provider.generate(
            LLMRequest(
                messages=[
                    LLMMessage(role="system", content="Ground answers in context."),
                    LLMMessage(role="user", content="Summarize gradient descent."),
                ],
                temperature=0.3,
            )
        )

    assert captured_urls == ["https://integrate.api.nvidia.com/v1/chat/completions"]
    assert captured_headers.get("authorization") == f"Bearer {secret_key}"
    assert resp.content == "Gradient descent minimizes loss."
    assert resp.provider == "nvidia"
    assert resp.model == "nvidia/nemotron-3-ultra-550b-a55b"
    assert secret_key not in caplog.text


def test_nvidia_json_mode_mapping_and_fallback_without_response_format():
    calls = []

    class FakeCompletions:
        def create(self, **kwargs):
            calls.append(dict(kwargs))
            if "response_format" in kwargs:
                raise BadRequestError(
                    "response_format unsupported",
                    response=_make_httpx_response(400),
                    body=None,
                )
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content='{"ok": true}'))]
            )

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions()))
    provider = NVIDIAProvider(
        api_key="nvapi-test",
        default_model="nvidia/nemotron-3-ultra-550b-a55b",
        default_max_tokens=4096,
        client=fake_client,
    )

    resp = provider.generate(
        LLMRequest(
            messages=[LLMMessage(role="user", content="Return JSON")],
            temperature=0.25,
            json_mode=True,
        )
    )
    assert resp.content == '{"ok": true}'
    assert calls[0]["response_format"] == {"type": "json_object"}
    assert "response_format" not in calls[1]


@pytest.mark.parametrize(
    ("exc_factory", "expected_fragment"),
    [
        (
            lambda: AuthenticationError(
                "Invalid key nvapi-secret-xyz",
                response=_make_httpx_response(401),
                body=None,
            ),
            "authentication failed",
        ),
        (
            lambda: RateLimitError(
                "Too many requests",
                response=_make_httpx_response(429),
                body=None,
            ),
            "rate limit",
        ),
        (
            lambda: APITimeoutError(request=_make_httpx_request()),
            "timed out",
        ),
        (
            lambda: APIConnectionError(request=_make_httpx_request()),
            "Unable to connect",
        ),
    ],
)
def test_nvidia_provider_error_mapping_and_secret_protection(caplog, exc_factory, expected_fragment):
    class FailingCompletions:
        def create(self, **kwargs):
            raise exc_factory()

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=FailingCompletions()))
    provider = NVIDIAProvider(
        api_key="nvapi-secret-xyz",
        default_model="nvidia/nemotron-3-ultra-550b-a55b",
        client=fake_client,
    )

    with caplog.at_level(logging.WARNING):
        with pytest.raises(LLMProviderError) as exc_info:
            provider.generate(LLMRequest(messages=[LLMMessage(role="user", content="Hi")]))

    assert expected_fragment in str(exc_info.value)
    assert "nvapi-secret-xyz" not in str(exc_info.value)
    assert "nvapi-secret-xyz" not in caplog.text


def test_nvidia_unexpected_empty_response_raises_error():
    class EmptyCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(choices=[])

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=EmptyCompletions()))
    provider = NVIDIAProvider(
        api_key="nvapi-test",
        default_model="nvidia/nemotron-3-ultra-550b-a55b",
        client=fake_client,
    )
    with pytest.raises(LLMProviderError, match="no completion choices"):
        provider.generate(LLMRequest(messages=[LLMMessage(role="user", content="Hi")]))


def test_ai_client_selects_nvidia_provider_without_groq_fallback():
    client = AIClient(default_provider="nvidia")
    assert client.fallback_providers == []

    provider = client.get_provider()
    assert isinstance(provider, NVIDIAProvider)
    assert provider.name == "nvidia"

    # Substituting a mocked client verifies AIClient.generate_text routes through NVIDIAProvider
    fake_sdk = SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(
                create=lambda **kwargs: SimpleNamespace(
                    choices=[SimpleNamespace(message=SimpleNamespace(content="Nemotron grounded answer"))]
                )
            )
        )
    )
    client.register_provider(
        "nvidia",
        NVIDIAProvider(
            api_key="nvapi-test",
            default_model="nvidia/nemotron-3-ultra-550b-a55b",
            client=fake_sdk,
        ),
    )
    text = client.generate_text([LLMMessage(role="user", content="Test")], AITaskConfig(temperature=0.3))
    assert text == "Nemotron grounded answer"


def test_nvidia_unclosed_think_token_limit_raises_error():
    class TruncatedThinkCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(content="<think>Still reasoning without closing tag"),
                        finish_reason="length",
                    )
                ]
            )

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=TruncatedThinkCompletions()))
    provider = NVIDIAProvider(
        api_key="nvapi-test",
        default_model="nvidia/nemotron-3-ultra-550b-a55b",
        client=fake_client,
    )
    with pytest.raises(LLMProviderError, match="exhausted output tokens"):
        provider.generate(LLMRequest(messages=[LLMMessage(role="user", content="Summarize")]))


def test_nvidia_content_block_list_extraction():
    class BlockCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content=[
                                {"type": "text", "text": "<think>trace</think>\n| A | B |"},
                                {"type": "text", "text": "| --- | --- |\n| 1 | 2 |"},
                            ]
                        ),
                        finish_reason="stop",
                    )
                ]
            )

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=BlockCompletions()))
    provider = NVIDIAProvider(
        api_key="nvapi-test",
        default_model="nvidia/nemotron-3-ultra-550b-a55b",
        client=fake_client,
    )
    resp = provider.generate(LLMRequest(messages=[LLMMessage(role="user", content="Table please")]))
    assert "<think>" not in resp.content
    assert "| A | B |" in resp.content
    assert "| 1 | 2 |" in resp.content
