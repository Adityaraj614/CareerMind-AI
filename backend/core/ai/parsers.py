import json
import re

from core.ai.exceptions import ResponseParseError


def truncate_context(context: str, max_chars: int = 12000) -> str:
    """Truncate context cleanly at a paragraph or sentence boundary within max_chars."""
    text = (context or "").strip()
    if len(text) <= max_chars:
        return text

    sliced = text[:max_chars]
    last_break = max(sliced.rfind("\n\n"), sliced.rfind(". "))
    if last_break > max_chars // 2:
        return sliced[: last_break + 1].strip()
    return sliced.strip()


def parse_json_response(raw_text: str) -> dict:
    """Parse a JSON object from an LLM response, stripping optional markdown fences."""
    text = (raw_text or "").strip()
    if not text:
        raise ResponseParseError("Empty JSON response.")

    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL | re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        start = text.find("{")
        end = text.rfind("}") + 1
        if start < 0 or end <= start:
            raise ResponseParseError("No JSON object found in response.") from exc
        try:
            parsed = json.loads(text[start:end])
        except json.JSONDecodeError as inner_exc:
            raise ResponseParseError("Invalid JSON object in response.") from inner_exc

    if not isinstance(parsed, dict):
        raise ResponseParseError("Expected top-level JSON object.")
    return parsed
