# =========================
# BASIC CHUNKING
# Fixed-size baseline chunking with configurable overlap
# =========================


def basic_chunking(
    text: str,
    chunk_size: int = 500,
    overlap: int = 50,
) -> list[str]:
    """Split text into fixed-size character chunks with configurable overlap."""
    if not text or not text.strip():
        return []

    if chunk_size <= 0:
        raise ValueError("chunk_size must be a positive integer")

    effective_overlap = max(0, min(overlap, chunk_size - 1))
    step = chunk_size - effective_overlap

    chunks: list[str] = []
    start = 0
    text_length = len(text)

    while start < text_length:
        end = min(start + chunk_size, text_length)
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= text_length:
            break
        start += step

    return chunks
