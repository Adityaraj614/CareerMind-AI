import math
import re
from collections import Counter

# =========================
# HIGH CHUNKING
# Heading-aware + topic/semantic boundary chunking
# =========================

_STOP_WORDS = frozenset({
    "the", "and", "for", "that", "this", "with", "from", "into", "about",
    "have", "has", "had", "was", "were", "are", "been", "being", "will",
    "would", "could", "should", "can", "may", "might", "also", "such",
    "than", "then", "them", "they", "their", "there", "these", "those",
    "what", "when", "where", "which", "while", "who", "whom", "whose",
    "not", "but", "all", "any", "each", "more", "most", "other", "some",
    "only", "own", "same", "too", "very", "just", "over", "under", "between",
})


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if len(t) > 2 and t not in _STOP_WORDS]


def _cosine_similarity(text_a: str, text_b: str) -> float:
    tokens_a = _tokenize(text_a)
    tokens_b = _tokenize(text_b)
    if not tokens_a or not tokens_b:
        return 0.0

    counts_a = Counter(tokens_a)
    counts_b = Counter(tokens_b)
    shared = set(counts_a) & set(counts_b)
    if not shared:
        return 0.0

    dot = sum(counts_a[w] * counts_b[w] for w in shared)
    norm_a = math.sqrt(sum(v * v for v in counts_a.values()))
    norm_b = math.sqrt(sum(v * v for v in counts_b.values()))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def _classify_heading(line: str) -> tuple[bool, int, str]:
    """Return (is_heading, level, cleaned_heading_text)."""
    stripped = line.strip()
    if not stripped:
        return False, 0, ""

    # Markdown headings: # Title, ## Subtitle
    md_match = re.match(r"^(#{1,4})\s+(.+)$", stripped)
    if md_match:
        level = 1 if len(md_match.group(1)) == 1 else 2
        return True, level, md_match.group(2).strip()

    # Ignore bullets, page numbers, URLs, or sentence endings
    if stripped[0] in {"•", "-", "*", "–", "—"}:
        return False, 0, ""
    if re.fullmatch(r"[\d\s/.-]+", stripped):
        return False, 0, ""
    if stripped.endswith((".", "?", "!", ";", ",")):
        return False, 0, ""

    # Numbered headings: "1. Introduction", "2.1 Gradient Descent"
    num_match = re.match(r"^(\d+(?:\.\d+)*)\.?\s+([A-Za-z].+)$", stripped)
    if num_match and len(stripped) <= 80 and len(stripped.split()) <= 10:
        depth = num_match.group(1).count(".") + 1
        level = 1 if depth == 1 else 2
        return True, level, stripped

    # Chapter / Unit / Module / Section prefixes
    if re.match(r"^(Chapter|Unit|Module|Section|Part|Topic)\s+\w+", stripped, re.IGNORECASE):
        if len(stripped) <= 80:
            return True, 1, stripped

    # ALL CAPS heading (at least 2 alpha chars, short line)
    alpha_chars = [c for c in stripped if c.isalpha()]
    if (
        len(alpha_chars) >= 3
        and stripped.upper() == stripped
        and len(stripped) <= 70
        and len(stripped.split()) <= 9
    ):
        return True, 1, stripped.title()

    # Title-like short standalone line without trailing punctuation
    words = stripped.split()
    if (
        2 <= len(words) <= 8
        and len(stripped) <= 60
        and ":" not in stripped[:-1]
        and sum(1 for w in words if w[0].isupper()) >= max(1, len(words) // 2)
    ):
        return True, 1, stripped.rstrip(":")

    return False, 0, ""


def _split_into_sentences(text: str) -> list[str]:
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    sentences: list[str] = []
    for para in paragraphs:
        # Collapse single line breaks inside paragraph before splitting sentences
        normalized = " ".join(para.split())
        parts = re.split(r"(?<=[.!?])\s+", normalized)
        for part in parts:
            part = part.strip()
            if part:
                sentences.append(part)
    return sentences


def _group_sentences_semantically(
    sentences: list[str],
    max_chunk_size: int,
    min_chunk_size: int,
    similarity_threshold: float,
    overlap_sentences: int,
) -> list[str]:
    """Group sentences into topic-coherent, size-bounded chunks."""
    if not sentences:
        return []

    chunks: list[str] = []
    current_sentences: list[str] = []
    current_len = 0

    for sentence in sentences:
        # Handle single sentence longer than max_chunk_size
        if len(sentence) > max_chunk_size:
            if current_sentences:
                chunks.append(" ".join(current_sentences))
                current_sentences = []
                current_len = 0
            words = sentence.split()
            line = ""
            for word in words:
                candidate = f"{line} {word}".strip() if line else word
                if len(candidate) <= max_chunk_size:
                    line = candidate
                else:
                    if line:
                        chunks.append(line)
                    line = word[:max_chunk_size] if len(word) > max_chunk_size else word
            if line:
                chunks.append(line)
            continue

        candidate_len = current_len + (1 if current_sentences else 0) + len(sentence)
        exceeds_max = bool(current_sentences) and candidate_len > max_chunk_size

        topic_shift = False
        if current_sentences and current_len >= min_chunk_size and not exceeds_max:
            recent_window = " ".join(current_sentences[-2:])
            similarity = _cosine_similarity(recent_window, sentence)
            if similarity < similarity_threshold:
                topic_shift = True

        if exceeds_max or topic_shift:
            chunks.append(" ".join(current_sentences))
            if overlap_sentences > 0 and exceeds_max:
                overlap = current_sentences[-overlap_sentences:]
                # Guard against repeating if overlap already exceeds limit with new sentence
                overlap_text = " ".join(overlap)
                if len(overlap_text) + 1 + len(sentence) <= max_chunk_size:
                    current_sentences = overlap.copy()
                    current_len = len(overlap_text)
                else:
                    current_sentences = []
                    current_len = 0
            else:
                current_sentences = []
                current_len = 0

        current_sentences.append(sentence)
        current_len += (1 if len(current_sentences) > 1 else 0) + len(sentence)

    if current_sentences:
        chunks.append(" ".join(current_sentences))

    return chunks


def high_chunking(
    text: str,
    document_name: str = "Unknown Document",
    max_chunk_size: int = 750,
    min_chunk_size: int = 220,
    similarity_threshold: float = 0.08,
    overlap_sentences: int = 1,
) -> list[dict]:
    """
    Heading-aware and topic/semantic-boundary chunking.

    Returns metadata-rich chunk dicts compatible with FAISS retrieval and source citations.
    """
    if not text or not text.strip():
        return []

    lines = text.split("\n")
    sections: list[tuple[str, str | None, list[str]]] = []

    current_section = "General"
    current_subsection: str | None = None
    current_lines: list[str] = []

    for raw_line in lines:
        line = raw_line.strip()
        if not line:
            if current_lines and current_lines[-1] != "":
                current_lines.append("")
            continue

        is_heading, level, heading_text = _classify_heading(line)
        if is_heading:
            if any(item.strip() for item in current_lines):
                sections.append((current_section, current_subsection, current_lines))
                current_lines = []

            if level == 1:
                current_section = heading_text
                current_subsection = None
            else:
                current_subsection = heading_text
        else:
            current_lines.append(line)

    if any(item.strip() for item in current_lines):
        sections.append((current_section, current_subsection, current_lines))

    chunks: list[dict] = []
    chunk_id = 0

    for section_name, subsection_name, body_lines in sections:
        section_text = "\n".join(body_lines).strip()
        if not section_text:
            continue

        sentences = _split_into_sentences(section_text)
        semantic_blocks = _group_sentences_semantically(
            sentences=sentences,
            max_chunk_size=max_chunk_size,
            min_chunk_size=min_chunk_size,
            similarity_threshold=similarity_threshold,
            overlap_sentences=overlap_sentences,
        )

        for block in semantic_blocks:
            if not block.strip():
                continue
            chunks.append({
                "chunk_id": chunk_id,
                "document": document_name,
                "section": section_name,
                "subsection": subsection_name,
                "content": block,
            })
            chunk_id += 1

    return chunks
