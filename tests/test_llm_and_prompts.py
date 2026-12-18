from types import SimpleNamespace
import pytest

from ai import llm


class FakeCompletions:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        next_item = self.responses.pop(0)
        if isinstance(next_item, Exception):
            raise next_item
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=next_item))]
        )


def make_fake_provider(responses):
    completions = FakeCompletions(responses)
    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=completions))
    provider = llm.GroqLLMProvider(api_key="test-key", client=fake_client)
    return provider, completions


def test_rag_response_includes_conversation_history_and_context():
    provider, completions = make_fake_provider(["Backpropagation computes gradients layer by layer."])
    history = [
        {"role": "user", "content": "What is backpropagation?"},
        {"role": "assistant", "content": "It is an algorithm to train neural networks."},
    ]

    answer = llm.generate_rag_response(
        question="Explain how it works.",
        context="Backpropagation applies the chain rule from output to input layers.",
        chat_history=history,
        provider=provider,
    )

    assert "gradients" in answer
    sent_messages = completions.calls[0]["messages"]
    assert sent_messages[0]["role"] == "system"
    assert sent_messages[1] == history[0]
    assert sent_messages[2] == history[1]
    assert "DOCUMENT CONTEXT" in sent_messages[3]["content"]
    assert "Explain how it works." in sent_messages[3]["content"]


def test_summary_exam_notes_and_beginner_generation():
    provider, _ = make_fake_provider([
        "Concise summary text.",
        '```json\n{"estimated_revision_minutes": 8, "important_topics": [{"title": "SGD", "explanation": "Iterative optimizer", "points": ["Step size", "Gradients", "Convergence"], "example": "Linear regression"}], "practice_questions": {"three_mark": ["Define SGD"], "five_mark": ["Explain SGD"], "long": ["Compare GD and SGD"]}, "key_concepts": [{"term": "Learning Rate", "definition": "Step multiplier"}], "revision_checklist": ["Review formulas"]}\n```',
        '{"topic": "Gradient Descent", "learning_level": "Beginner", "estimated_learning_minutes": 10, "difficulty": "Easy", "simplified_explanation": {"title": "What is it?", "paragraphs": ["A way to minimize error."], "analogy": "Walking downhill in fog"}, "how_it_works": [{"label": "Step 1", "title": "Measure slope", "description": "Check direction."}], "examples": [{"title": "Hill", "description": "Step down."}], "takeaways": ["Follow slope"], "learned": ["Core intuition"]}',
    ])

    summary = llm.generate_summary("Sample context", provider=provider)
    assert summary == "Concise summary text."

    raw_exam = llm.generate_exam_notes("Sample context", provider=provider)
    notes = llm.normalize_exam_notes(llm.parse_json_response(raw_exam))
    assert notes["estimated_revision_minutes"] == 8
    assert notes["important_topics"][0]["title"] == "SGD"
    assert notes["revision_checklist"][0]["text"] == "Review formulas"

    raw_beginner = llm.generate_beginner_mode("Sample context", provider=provider)
    guide = llm.normalize_beginner_guide(llm.parse_json_response(raw_beginner))
    assert guide["topic"] == "Gradient Descent"
    assert guide["how_it_works"][0]["title"] == "Measure slope"


def test_missing_api_key_raises_llm_provider_error():
    provider = llm.GroqLLMProvider(api_key="")
    with pytest.raises(llm.LLMProviderError, match="GROQ_API_KEY"):
        provider.complete([{"role": "user", "content": "hi"}])
