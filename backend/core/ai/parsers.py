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
    """Parse a JSON object from an LLM response, stripping optional reasoning tags and fences."""
    text = (raw_text or "").strip()
    if not text:
        raise ResponseParseError("Empty JSON response.")

    text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<think>.*$", "", text, flags=re.DOTALL | re.IGNORECASE).strip()
    if not text:
        raise ResponseParseError("Empty JSON response.")

    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL | re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        decoder = json.JSONDecoder()
        parsed = None
        search_idx = 0
        while True:
            start = text.find("{", search_idx)
            if start < 0:
                break
            try:
                candidate, _ = decoder.raw_decode(text, start)
                if isinstance(candidate, dict):
                    parsed = candidate
                    break
            except json.JSONDecodeError:
                pass
            search_idx = start + 1

        if parsed is None:
            if text.find("{") < 0:
                raise ResponseParseError("No JSON object found in response.") from exc
            raise ResponseParseError("Invalid JSON object in response.") from exc

    if not isinstance(parsed, dict):
        raise ResponseParseError("Expected top-level JSON object.")
    return parsed
