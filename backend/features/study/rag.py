import re

import faiss
import numpy as np

from core.ai.embeddings import EmbeddingService, get_embedding_service

_REFERENTIAL_CUES = frozenset({
    "it", "this", "that", "these", "those", "they", "them", "their",
    "above", "previous", "earlier", "second", "first", "third", "next",
})

_FOLLOW_UP_CUES = _REFERENTIAL_CUES | frozenset({
    "more", "elaborate", "clarify", "explain", "example", "examples",
    "why", "how", "compare", "difference",
})


def create_faiss_index(embeddings: np.ndarray):
    """Create a FAISS L2 index from a 2D embedding array."""
    vectors = np.asarray(embeddings, dtype="float32")
    if vectors.ndim != 2 or vectors.shape[0] == 0 or vectors.shape[1] == 0:
        raise ValueError("Cannot build FAISS index from empty or invalid embeddings.")

    dimension = vectors.shape[1]
    index = faiss.IndexFlatL2(dimension)
    index.add(vectors)
    return index


def search_similar_chunks(
    query: str,
    chunks: list,
    index,
    top_k: int = 5,
    embedding_service: EmbeddingService | None = None,
) -> list[dict]:
    """Retrieve the top-k most similar chunks from FAISS, handling small indices safely."""
    if not query or not query.strip() or not chunks or index is None or index.ntotal <= 0:
        return []

    effective_k = min(max(1, top_k), len(chunks), int(index.ntotal))
    embedder = embedding_service or get_embedding_service()
    query_embedding = embedder.encode([query])
    if query_embedding.ndim == 1:
        query_embedding = query_embedding.reshape(1, -1)

    distances, indices = index.search(query_embedding, effective_k)

    retrieved_chunks: list[dict] = []
    seen_indices: set[int] = set()

    for pos, idx in enumerate(indices[0]):
        int_idx = int(idx)
        if int_idx < 0 or int_idx >= len(chunks) or int_idx in seen_indices:
            continue
        seen_indices.add(int_idx)

        chunk = chunks[int_idx]
        distance = float(distances[0][pos]) if distances is not None and len(distances[0]) > pos else None

        if isinstance(chunk, dict):
            retrieved_chunks.append({
                "chunk_id": chunk.get("chunk_id"),
                "document": chunk.get("document"),
                "section": chunk.get("section"),
                "subsection": chunk.get("subsection"),
                "content": chunk.get("content", ""),
                "score": distance,
            })
        else:
            retrieved_chunks.append({
                "chunk_id": None,
                "document": None,
                "section": None,
                "subsection": None,
                "content": str(chunk),
                "score": distance,
            })

    return retrieved_chunks


def build_retrieval_query(question: str, chat_history: list[dict]) -> str:
    """Enrich short or referential follow-up questions with recent user turn context for FAISS."""
    cleaned = question.strip()
    if not chat_history:
        return cleaned

    tokens = re.findall(r"[a-z0-9]+", cleaned.lower())
    is_follow_up = (
        (len(tokens) <= 8 and any(token in _FOLLOW_UP_CUES for token in tokens))
        or (len(tokens) <= 14 and any(token in _REFERENTIAL_CUES for token in tokens))
    )
    if not is_follow_up:
        return cleaned

    previous_user_questions = [
        str(msg.get("content") or "").strip()
        for msg in chat_history
        if isinstance(msg, dict) and msg.get("role") == "user" and str(msg.get("content") or "").strip()
    ]
    if not previous_user_questions:
        return cleaned

    return f"{previous_user_questions[-1]} {cleaned}"


def select_basic_generation_chunks(chunks: list) -> list:
    if not chunks:
        return []
    target_count = 10
    total_chunks = len(chunks)
    if total_chunks <= target_count:
        return chunks

    selected_indices = []
    seen_indices = set()
    for position in range(target_count):
        index = round(position * (total_chunks - 1) / (target_count - 1))
        if index in seen_indices:
            continue
        seen_indices.add(index)
        selected_indices.append(index)

    return [chunks[index] for index in selected_indices]


def select_medium_generation_chunks(chunks: list) -> list:
    if not chunks:
        return []
    target_count = 15
    window_size = 5
    total_chunks = len(chunks)
    if total_chunks <= target_count:
        return chunks

    middle_start = max(0, (total_chunks // 2) - (window_size // 2))
    candidate_indices = [
        *range(0, window_size),
        *range(middle_start, middle_start + window_size),
        *range(total_chunks - window_size, total_chunks),
    ]

    selected_indices = []
    seen_indices = set()
    for index in candidate_indices:
        if index < 0 or index >= total_chunks or index in seen_indices:
            continue
        seen_indices.add(index)
        selected_indices.append(index)

    selected_indices.sort()
    return [chunks[index] for index in selected_indices]


def select_high_generation_chunks(chunks: list) -> list:
    if not chunks:
        return []
    target_count = 20
    total_chunks = len(chunks)
    if total_chunks <= target_count:
        return chunks

    sections: dict[str, list[int]] = {}
    section_order: list[str] = []
    for index, chunk in enumerate(chunks):
        section = (
            chunk.get("section") or f"unknown_section_{index}"
            if isinstance(chunk, dict)
            else f"unknown_section_{index}"
        )
        if section not in sections:
            sections[section] = []
            section_order.append(section)
        sections[section].append(index)

    seen_indices: set[int] = set()

    def add_index(idx: int):
        if len(seen_indices) >= target_count or idx in seen_indices:
            return
        seen_indices.add(idx)

    for section in section_order:
        if len(seen_indices) >= target_count:
            break
        add_index(sections[section][0])

    for section in section_order:
        if len(seen_indices) >= target_count:
            break
        section_indices = sections[section]
        if len(section_indices) <= 2:
            continue
        add_index(section_indices[len(section_indices) // 2])

    return [chunks[index] for index in sorted(seen_indices)]


def format_chunk_with_metadata(chunk: dict | str) -> str:
    """Format a chunk string or dict while preserving section, subsection, and page headers if present."""
    if not isinstance(chunk, dict):
        return str(chunk or "").strip()

    content = str(chunk.get("content") or "").strip()
    if not content:
        return ""

    header_parts: list[str] = []
    section = str(chunk.get("section") or "").strip()
    subsection = str(chunk.get("subsection") or "").strip()
    page = chunk.get("page") or chunk.get("page_number")

    if section and subsection:
        header_parts.append(f"Section: {section} > {subsection}")
    elif section:
        header_parts.append(f"Section: {section}")
    if page is not None and str(page).strip():
        header_parts.append(f"Page: {page}")

    if header_parts:
        return f"[{' | '.join(header_parts)}]\n{content}"
    return content


def batch_texts_for_reduction(segments: list[str], batch_char_limit: int = 9000) -> list[str]:
    """Pack ordered text segments into batches respecting batch_char_limit without dropping middle items."""
    safe_limit = max(1000, int(batch_char_limit))
    cleaned_segments = [seg.strip() for seg in segments if seg and seg.strip()]
    if not cleaned_segments:
        return []

    batches: list[str] = []
    current_parts: list[str] = []
    current_len = 0

    for segment in cleaned_segments:
        if len(segment) > safe_limit:
            if current_parts:
                batches.append("\n\n".join(current_parts))
                current_parts = []
                current_len = 0
            start = 0
            while start < len(segment):
                piece = segment[start : start + safe_limit].strip()
                if piece:
                    batches.append(piece)
                start += safe_limit
            continue

        added_len = len(segment) + (2 if current_parts else 0)
        if current_parts and current_len + added_len > safe_limit:
            batches.append("\n\n".join(current_parts))
            current_parts = [segment]
            current_len = len(segment)
        else:
            current_parts.append(segment)
            current_len += added_len

    if current_parts:
        batches.append("\n\n".join(current_parts))

    return batches


def batch_chunks_for_hierarchical_summary(chunks: list, batch_char_limit: int = 9000) -> list[str]:
    """Format all document chunks in order and partition them into bounded synthesis batches."""
    formatted = [format_chunk_with_metadata(chunk) for chunk in (chunks or [])]
    return batch_texts_for_reduction(formatted, batch_char_limit=batch_char_limit)


def build_generation_context_from_chunks(chunks: list, processing_mode: str | None) -> str | None:
    if not chunks:
        return None
    if processing_mode == "basic":
        generation_chunks = select_basic_generation_chunks(chunks)
    elif processing_mode == "medium":
        generation_chunks = select_medium_generation_chunks(chunks)
    else:
        generation_chunks = select_high_generation_chunks(chunks)

    parts = []
    for chunk in generation_chunks:
        text = format_chunk_with_metadata(chunk)
        if text:
            parts.append(text)
    return "\n\n".join(parts) if parts else None
