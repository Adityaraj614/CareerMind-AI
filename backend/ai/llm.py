import json
import logging
import re
from typing import Any

from openai import APIConnectionError, APITimeoutError, OpenAI, OpenAIError, RateLimitError

from config import (
    GROQ_API_KEY,
    GROQ_BASE_URL,
    GROQ_FALLBACK_MODEL,
    GROQ_MODEL,
    LLM_MAX_TOKENS,
    LLM_TIMEOUT_SECONDS,
    MAX_CONTEXT_CHARS,
    MAX_HISTORY_TURNS,
)

logger = logging.getLogger("careermind.llm")


class LLMProviderError(RuntimeError):
    """Raised when the configured LLM provider is unavailable or fails."""


class GroqLLMProvider:
    """Lazy OpenAI-compatible Groq provider with timeout, retries, and optional fallback model."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = GROQ_BASE_URL,
        model: str = GROQ_MODEL,
        fallback_model: str = GROQ_FALLBACK_MODEL,
        timeout: float = LLM_TIMEOUT_SECONDS,
        max_tokens: int = LLM_MAX_TOKENS,
        client: Any = None,
    ):
        self.api_key = (api_key if api_key is not None else GROQ_API_KEY).strip()
        self.base_url = base_url
        self.model = model
        self.fallback_model = fallback_model.strip()
        self.timeout = timeout
        self.max_tokens = max_tokens
        self._client = client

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

    def complete(
        self,
        messages: list[dict[str, str]],
        temperature: float = 0.3,
        max_tokens: int | None = None,
        json_mode: bool = False,
    ) -> str:
        client = self._get_client()
        models_to_try = [self.model]
        if self.fallback_model and self.fallback_model != self.model:
            models_to_try.append(self.fallback_model)

        last_exc: Exception | None = None

        for model_name in models_to_try:
            kwargs: dict[str, Any] = {
                "model": model_name,
                "messages": messages,
                "temperature": temperature,
                "max_tokens": max_tokens or self.max_tokens,
            }
            if json_mode:
                kwargs["response_format"] = {"type": "json_object"}

            try:
                response = client.chat.completions.create(**kwargs)
                content = response.choices[0].message.content or ""
                if not content.strip():
                    raise LLMProviderError("LLM returned an empty response.")
                return content
            except (APITimeoutError, APIConnectionError, RateLimitError) as exc:
                logger.warning("Groq call failed on model=%s: %s", model_name, exc)
                last_exc = exc
            except OpenAIError as exc:
                # Some models/endpoints reject response_format; retry once without json_mode
                if json_mode and "response_format" in str(exc).lower():
                    try:
                        kwargs.pop("response_format", None)
                        response = client.chat.completions.create(**kwargs)
                        content = response.choices[0].message.content or ""
                        if content.strip():
                            return content
                    except OpenAIError as retry_exc:
                        last_exc = retry_exc
                else:
                    logger.warning("Groq API error on model=%s: %s", model_name, exc)
                    last_exc = exc

        raise LLMProviderError("Unable to complete LLM request.") from last_exc


_default_provider: GroqLLMProvider | None = None


def get_llm_provider() -> GroqLLMProvider:
    """Return the default Groq LLM provider instance."""
    global _default_provider
    if _default_provider is None:
        _default_provider = GroqLLMProvider()
    return _default_provider


def set_llm_provider(provider: GroqLLMProvider | None) -> None:
    """Override the default LLM provider (useful for tests or custom backends)."""
    global _default_provider
    _default_provider = provider


def truncate_context(context: str, max_chars: int = MAX_CONTEXT_CHARS) -> str:
    """Truncate context cleanly at a paragraph or word boundary within max_chars."""
    text = (context or "").strip()
    if len(text) <= max_chars:
        return text

    sliced = text[:max_chars]
    last_break = max(sliced.rfind("\n\n"), sliced.rfind(". "))
    if last_break > max_chars // 2:
        return sliced[: last_break + 1].strip()
    return sliced.strip()


def format_chat_history(
    chat_history: list[dict] | None,
    max_turns: int = MAX_HISTORY_TURNS,
    max_chars_per_message: int = 800,
) -> list[dict[str, str]]:
    """Sanitize and bound recent chat history turns for LLM messages."""
    if not chat_history:
        return []

    max_messages = max_turns * 2
    recent = chat_history[-max_messages:]
    formatted: list[dict[str, str]] = []

    for msg in recent:
        if not isinstance(msg, dict):
            continue
        role = msg.get("role")
        content = str(msg.get("content") or "").strip()
        if role not in {"user", "assistant"} or not content:
            continue
        if len(content) > max_chars_per_message:
            content = content[:max_chars_per_message].rstrip() + "..."
        formatted.append({"role": role, "content": content})

    return formatted


def parse_json_response(raw_text: str) -> dict:
    """Parse JSON from an LLM response, stripping optional markdown fences."""
    text = (raw_text or "").strip()
    if not text:
        raise ValueError("Empty JSON response.")

    # Strip ```json ... ``` wrappers if present
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL | re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}") + 1
        if start < 0 or end <= start:
            raise ValueError("No JSON object found in response.")
        parsed = json.loads(text[start:end])

    if not isinstance(parsed, dict):
        raise ValueError("Expected top-level JSON object.")
    return parsed


def generate_rag_response(
    question: str,
    context: str,
    chat_history: list[dict] | None = None,
    provider: GroqLLMProvider | None = None,
) -> str:
    """Generate a document-grounded RAG response using both retrieved context and chat history."""
    bounded_context = truncate_context(context)
    history_messages = format_chat_history(chat_history)

    system_prompt = (
        "You are CareerMind AI Study Assistant.\n"
        "Answer the user's question ONLY using the provided DOCUMENT CONTEXT.\n"
        "If the user asks a follow-up question referencing earlier turns in the conversation "
        "(such as 'explain that', 'give an example', or 'elaborate on the second point'), "
        "use the conversation history to understand what they are referring to, while grounding "
        "all factual answers strictly in the DOCUMENT CONTEXT.\n"
        'If the answer is not found in the DOCUMENT CONTEXT, reply exactly:\n'
        '"Answer not found in uploaded document."'
    )

    user_prompt = (
        "=========================\n"
        "DOCUMENT CONTEXT\n"
        "=========================\n\n"
        f"{bounded_context}\n\n"
        "=========================\n"
        "QUESTION\n"
        "=========================\n\n"
        f"{question}\n\n"
        "=========================\n"
        "ANSWER\n"
        "========================="
    )

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    messages.extend(history_messages)
    messages.append({"role": "user", "content": user_prompt})

    active_provider = provider or get_llm_provider()
    return active_provider.complete(messages=messages, temperature=0.3)


def generate_summary(
    context: str,
    provider: GroqLLMProvider | None = None,
) -> str:
    """Generate a structured, concise study summary from document context."""
    bounded_context = truncate_context(context)
    prompt = f"""You are an AI Study Assistant.

Analyze the provided study material and generate a clear,
well-structured summary.

Keep the summary concise and readable.
Use paragraphs or bullet points when appropriate.
Requirements:
- Focus on the most important concepts
- Keep explanations concise but meaningful
- Preserve important terminology
- Organize information logically
- Avoid unnecessary repetition
- Ground every claim in the provided material

=========================
DOCUMENT CONTENT
=========================

{bounded_context}

=========================
SUMMARY
========================="""

    active_provider = provider or get_llm_provider()
    return active_provider.complete(
        messages=[{"role": "user", "content": prompt}],
        temperature=0.4,
    )


def generate_exam_notes(
    context: str,
    provider: GroqLLMProvider | None = None,
) -> str:
    """Generate structured JSON exam revision notes from document context."""
    bounded_context = truncate_context(context)
    prompt = f"""You are an AI Study Assistant creating exam revision notes.

Analyze the provided study material and return ONLY valid JSON.
Do not wrap the JSON in markdown.

The notes must be concise, scannable, and useful for students before exams.

JSON schema:
{{
  "estimated_revision_minutes": 10,
  "important_topics": [
    {{
      "title": "Topic name",
      "explanation": "One concise revision explanation.",
      "points": ["Short point", "Short point", "Short point"],
      "example": "Mini example"
    }}
  ],
  "practice_questions": {{
    "three_mark": ["Question", "Question"],
    "five_mark": ["Question", "Question"],
    "long": ["Question"]
  }},
  "key_concepts": [
    {{
      "term": "Concept",
      "definition": "Short exam-friendly definition"
    }}
  ],
  "revision_checklist": [
    {{
      "text": "Revision task",
      "completed": false
    }}
  ]
}}

Requirements:
- Provide 4 to 6 important topics.
- Each topic must have 3 short bullet points.
- Provide 3 to 5 questions per question category.
- Provide 6 to 10 key concepts.
- Provide 4 to 6 checklist items.
- Keep all text grounded in the uploaded material.

=========================
DOCUMENT CONTENT
=========================

{bounded_context}"""

    active_provider = provider or get_llm_provider()
    return active_provider.complete(
        messages=[{"role": "user", "content": prompt}],
        temperature=0.25,
        json_mode=True,
    )


def generate_beginner_mode(
    context: str,
    provider: GroqLLMProvider | None = None,
) -> str:
    """Generate a structured JSON beginner-friendly learning guide from document context."""
    bounded_context = truncate_context(context)
    prompt = f"""You are an AI tutor for beginner students.

Analyze the uploaded study material and return ONLY valid JSON.
Do not wrap the JSON in markdown.

Create a calm, simple learning guide that explains difficult concepts in
plain language with analogies, steps, examples, and revision takeaways.

JSON schema:
{{
  "topic": "Main topic",
  "learning_level": "Beginner",
  "estimated_learning_minutes": 12,
  "difficulty": "Easy -> Medium",
  "simplified_explanation": {{
    "title": "What is this topic?",
    "paragraphs": [
      "Short beginner-friendly paragraph.",
      "Another simple paragraph."
    ],
    "analogy": "Think of it like..."
  }},
  "how_it_works": [
    {{
      "label": "Step 1",
      "title": "Simple step title",
      "description": "One short explanation."
    }}
  ],
  "examples": [
    {{
      "title": "Real-world example",
      "description": "Simple explanation of the example."
    }}
  ],
  "takeaways": [
    "Short revision point"
  ],
  "learned": [
    "What the learner now understands"
  ]
}}

Requirements:
- Use simple, conversational language.
- Avoid textbook wording.
- Use 3 to 5 steps.
- Use 3 real-world examples.
- Use 4 to 6 quick takeaways.
- Use 4 completion points.
- Keep everything grounded in the uploaded material.

=========================
DOCUMENT CONTENT
=========================

{bounded_context}"""

    active_provider = provider or get_llm_provider()
    return active_provider.complete(
        messages=[{"role": "user", "content": prompt}],
        temperature=0.35,
        json_mode=True,
    )


def normalize_exam_notes(data: dict) -> dict:
    """Ensure exam notes JSON conforms to expected UI schema."""
    practice = data.get("practice_questions") if isinstance(data.get("practice_questions"), dict) else {}
    topics = []
    for item in data.get("important_topics") or []:
        if not isinstance(item, dict):
            continue
        topics.append({
            "title": str(item.get("title") or "Revision Topic"),
            "explanation": str(item.get("explanation") or ""),
            "points": [str(p) for p in (item.get("points") or []) if str(p).strip()],
            "example": str(item.get("example") or ""),
        })

    concepts = []
    for item in data.get("key_concepts") or []:
        if not isinstance(item, dict):
            continue
        concepts.append({
            "term": str(item.get("term") or "Concept"),
            "definition": str(item.get("definition") or ""),
        })

    checklist = []
    for item in data.get("revision_checklist") or []:
        if isinstance(item, dict):
            checklist.append({
                "text": str(item.get("text") or "Revision task"),
                "completed": bool(item.get("completed", False)),
            })
        elif isinstance(item, str) and item.strip():
            checklist.append({"text": item.strip(), "completed": False})

    raw_minutes = data.get("estimated_revision_minutes", 10)
    try:
        minutes = max(1, int(raw_minutes))
    except (TypeError, ValueError):
        minutes = 10

    return {
        "estimated_revision_minutes": minutes,
        "important_topics": topics,
        "practice_questions": {
            "three_mark": [str(q) for q in (practice.get("three_mark") or []) if str(q).strip()],
            "five_mark": [str(q) for q in (practice.get("five_mark") or []) if str(q).strip()],
            "long": [str(q) for q in (practice.get("long") or []) if str(q).strip()],
        },
        "key_concepts": concepts,
        "revision_checklist": checklist,
    }


def normalize_beginner_guide(data: dict) -> dict:
    """Ensure beginner mode JSON conforms to expected UI schema."""
    explanation = data.get("simplified_explanation")
    if not isinstance(explanation, dict):
        explanation = {}

    steps = []
    for idx, step in enumerate(data.get("how_it_works") or [], start=1):
        if not isinstance(step, dict):
            continue
        steps.append({
            "label": str(step.get("label") or f"Step {idx}"),
            "title": str(step.get("title") or "Learning step"),
            "description": str(step.get("description") or ""),
        })

    examples = []
    for ex in data.get("examples") or []:
        if not isinstance(ex, dict):
            continue
        examples.append({
            "title": str(ex.get("title") or "Example"),
            "description": str(ex.get("description") or ""),
        })

    raw_minutes = data.get("estimated_learning_minutes", 12)
    try:
        minutes = max(1, int(raw_minutes))
    except (TypeError, ValueError):
        minutes = 12

    return {
        "topic": str(data.get("topic") or "Study Material"),
        "learning_level": str(data.get("learning_level") or "Beginner"),
        "estimated_learning_minutes": minutes,
        "difficulty": str(data.get("difficulty") or "Easy -> Medium"),
        "simplified_explanation": {
            "title": str(explanation.get("title") or "What is this topic?"),
            "paragraphs": [str(p) for p in (explanation.get("paragraphs") or []) if str(p).strip()],
            "analogy": str(explanation.get("analogy") or ""),
        },
        "how_it_works": steps,
        "examples": examples,
        "takeaways": [str(t) for t in (data.get("takeaways") or []) if str(t).strip()],
        "learned": [str(item) for item in (data.get("learned") or []) if str(item).strip()],
    }
