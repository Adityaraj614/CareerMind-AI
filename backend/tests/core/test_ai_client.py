import pytest

from core.ai.client import AIClient
from core.ai.exceptions import LLMProviderError, ProviderNotConfiguredError
from core.ai.providers.base import BaseLLMProvider
from core.ai.providers.groq import GroqProvider
from core.ai.types import AITaskConfig, LLMMessage, LLMRequest, LLMResponse


class StubProvider(BaseLLMProvider):
    def __init__(self, name: str, reply: str | Exception, configured: bool = True):
        self.name = name
        self._reply = reply
        self._configured = configured
        self.requests: list[LLMRequest] = []

    def is_configured(self) -> bool:
        return self._configured

    def generate(self, request: LLMRequest) -> LLMResponse:
        self.requests.append(request)
        if isinstance(self._reply, Exception):
            raise self._reply
        return LLMResponse(content=self._reply, provider=self.name, model=request.model or "stub-model")


def test_ai_client_routes_to_configured_provider_without_hardcoded_model():
    primary = StubProvider("mock-a", "Response from A")
    secondary = StubProvider("mock-b", "Response from B")
    client = AIClient(default_provider="mock-a", providers={"mock-a": primary, "mock-b": secondary})

    result = client.generate_text(
        [LLMMessage(role="user", content="Hello")],
        AITaskConfig(temperature=0.2, json_mode=True),
    )
    assert result == "Response from A"
    assert len(primary.requests) == 1
    assert primary.requests[0].json_mode is True

    result_b = client.generate_text(
        [LLMMessage(role="user", content="Hi")],
        AITaskConfig(provider="mock-b"),
    )
    assert result_b == "Response from B"


def test_ai_client_fallback_provider_chain_and_unknown_provider():
    failing = StubProvider("primary", LLMProviderError("rate limit"))
    backup = StubProvider("backup", "Recovered response")
    client = AIClient(
        default_provider="primary",
        fallback_providers=["backup"],
        providers={"primary": failing, "backup": backup},
    )

    resp = client.generate(LLMRequest(messages=[LLMMessage(role="user", content="Test")]))
    assert resp.content == "Recovered response"
    assert resp.provider == "backup"

    with pytest.raises(ProviderNotConfiguredError):
        client.get_provider("unregistered-provider")


def test_groq_provider_missing_api_key_raises_error():
    provider = GroqProvider(api_key="")
    assert provider.is_configured() is False
    with pytest.raises(LLMProviderError, match="GROQ_API_KEY"):
        provider.generate(LLMRequest(messages=[LLMMessage(role="user", content="hi")]))


def test_ai_client_lazy_provider_factory_registration():
    created = []

    def factory():
        inst = StubProvider("custom-provider", "Hello from lazy factory")
        created.append(inst)
        return inst

    client = AIClient(default_provider="custom-provider")
    client.register_factory("custom-provider", factory)
    assert created == []

    output = client.generate_text([LLMMessage(role="user", content="Ping")])
    assert output == "Hello from lazy factory"
    assert len(created) == 1

