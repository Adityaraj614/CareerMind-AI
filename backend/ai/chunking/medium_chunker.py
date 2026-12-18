import re

# =========================
# MEDIUM CHUNKING
# Paragraph-aware accumulation chunking with section overlap
# =========================


def _split_oversized_section(section: str, max_chunk_size: int) -> list[str]:
    """Split a single long paragraph into sentence- or word-bounded pieces."""
    sentences = [
        s.strip()
        for s in re.split(r"(?<=[.!?])\s+", section)
        if s.strip()
    ]
    if len(sentences) <= 1 and len(section) <= max_chunk_size:
        return [section]

    pieces: list[str] = []
    current = ""

    for sentence in sentences:
        if len(sentence) > max_chunk_size:
            if current:
                pieces.append(current)
                current = ""
            # Hard-wrap single ultra-long sentence at word boundaries
            words = sentence.split()
            line = ""
            for word in words:
                candidate = f"{line} {word}".strip() if line else word
                if len(candidate) <= max_chunk_size:
                    line = candidate
                else:
                    if line:
                        pieces.append(line)
                    line = word[:max_chunk_size] if len(word) > max_chunk_size else word
            if line:
                pieces.append(line)
            continue

        candidate = f"{current} {sentence}".strip() if current else sentence
        if len(candidate) <= max_chunk_size:
            current = candidate
        else:
            if current:
                pieces.append(current)
            current = sentence

    if current:
        pieces.append(current)

    return pieces


def medium_chunking(
    text: str,
    max_chunk_size: int = 500,
    overlap_sections: int = 1,
) -> list[str]:
    """Split text along paragraph and bullet boundaries with configurable section overlap."""
    if not text or not text.strip():
        return []

    if max_chunk_size <= 0:
        raise ValueError("max_chunk_size must be a positive integer")

    raw_sections = re.split(r"\n\s*\n|•", text)

    sections: list[str] = []
    for raw in raw_sections:
        cleaned = raw.strip()
        if not cleaned:
            continue
        if len(cleaned) > max_chunk_size:
            sections.extend(_split_oversized_section(cleaned, max_chunk_size))
        else:
            sections.append(cleaned)

    if not sections:
        return []

    chunks: list[str] = []
    current_chunk: list[str] = []
    current_length = 0
    safe_overlap = max(0, overlap_sections)

    for section in sections:
        section_length = len(section)
        separator_len = 2 if current_chunk else 0

        if current_chunk and (current_length + separator_len + section_length > max_chunk_size):
            chunks.append("\n\n".join(current_chunk))

            overlap = (
                current_chunk[-safe_overlap:]
                if safe_overlap > 0
                else []
            )
            # Ensure overlap itself leaves room or does not endlessly repeat single section
            if len(overlap) == len(current_chunk) and len(current_chunk) == 1:
                overlap = []

            current_chunk = overlap.copy()
            current_length = sum(len(s) for s in current_chunk) + max(0, len(current_chunk) - 1) * 2

        current_chunk.append(section)
        current_length += (2 if len(current_chunk) > 1 else 0) + section_length

    if current_chunk:
        chunks.append("\n\n".join(current_chunk))

    return chunks
