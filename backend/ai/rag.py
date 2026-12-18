import logging
import re
import threading
from pathlib import Path

import faiss
import numpy as np

from config import EMBEDDING_DEVICE, EMBEDDING_MODEL_NAME

logger = logging.getLogger("careermind.rag")

_model_lock = threading.Lock()
_embedding_model = None
_active_device = None


def resolve_embedding_device(preferred: str = EMBEDDING_DEVICE) -> str:
    """Resolve the compute device ('cuda' or 'cpu') safely."""
    pref = (preferred or "auto").strip().lower()
    if pref == "cpu":
        return "cpu"

    try:
        import torch

        if torch.cuda.is_available():
            return "cuda"
        if pref == "cuda":
            logger.warning("EMBEDDING_DEVICE=cuda requested, but CUDA is unavailable. Falling back to CPU.")
        return "cpu"
    except Exception as exc:
        logger.warning("PyTorch CUDA detection failed (%s). Falling back to CPU.", exc)
        return "cpu"


def get_embedding_device() -> str:
    """Return the active embedding device, resolving it if not yet initialized."""
    global _active_device
    if _active_device is None:
        _active_device = resolve_embedding_device()
    return _active_device


def get_embedding_model(force_cpu: bool = False):
    """Lazily initialize and cache the SentenceTransformer embedding model."""
    global _embedding_model, _active_device

    with _model_lock:
        if _embedding_model is not None and not force_cpu:
            return _embedding_model

        from sentence_transformers import SentenceTransformer

        target_device = "cpu" if force_cpu else resolve_embedding_device()
        try:
            logger.info("Loading embedding model %s on device=%s", EMBEDDING_MODEL_NAME, target_device)
            _embedding_model = SentenceTransformer(EMBEDDING_MODEL_NAME, device=target_device)
            _active_device = target_device
        except Exception as exc:
            if target_device != "cpu":
                logger.warning(
                    "Failed to load embedding model on %s (%s). Retrying on CPU.",
                    target_device,
                    exc,
                )
                _embedding_model = SentenceTransformer(EMBEDDING_MODEL_NAME, device="cpu")
                _active_device = "cpu"
            else:
                raise

        return _embedding_model


def extract_text_from_pdf(pdf_path: str | Path) -> str:
    """Extract text from all pages of a PDF file with corruption/encryption handling."""
    path = Path(pdf_path)
    if not path.is_file():
        raise ValueError("Uploaded PDF file could not be found.")
    if path.stat().st_size == 0:
        raise ValueError("Uploaded PDF file is empty.")

    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise RuntimeError("pypdf dependency is not installed.") from exc

    try:
        reader = PdfReader(str(path))
        if getattr(reader, "is_encrypted", False):
            try:
                decrypt_result = reader.decrypt("")
                if not decrypt_result:
                    raise ValueError("Encrypted PDFs requiring a password are not supported.")
            except ValueError:
                raise
            except Exception as exc:
                raise ValueError("Encrypted PDFs requiring a password are not supported.") from exc

        if not getattr(reader, "pages", None):
            return ""

        pages_text: list[str] = []
        for page in reader.pages:
            text = page.extract_text() or ""
            if text.strip():
                pages_text.append(text)

        return "\n".join(pages_text)
    except ValueError:
        raise
    except Exception as exc:
        logger.warning("PDF extraction failed for %s: %s", path.name, exc)
        raise ValueError("Unable to read PDF file. It may be corrupted or unsupported.") from exc


def clean_text(text: str) -> str:
    """Clean extracted PDF text while preserving paragraph structure."""
    if not text:
        return ""

    # Strip null bytes and non-printable control chars (preserve \n and \t)
    text = text.replace("\x00", "")
    text = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)

    # Normalize line endings
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    # Join words broken by end-of-line hyphenation (e.g. "learn-\ning" -> "learning")
    text = re.sub(r"([A-Za-z])-\n([a-z])", r"\1\2", text)

    # Preserve paragraph breaks
    text = re.sub(r"\n\s*\n", "\n\n", text)

    lines = text.split("\n")
    cleaned_lines = [" ".join(line.split()) for line in lines]

    cleaned_text = "\n".join(cleaned_lines)
    cleaned_text = re.sub(r"\n{3,}", "\n\n", cleaned_text)
    return cleaned_text.strip()


def _encode_texts(texts: list[str]) -> np.ndarray:
    model = get_embedding_model()
    try:
        embeddings = model.encode(texts)
    except RuntimeError as exc:
        if get_embedding_device() != "cpu":
            logger.warning("CUDA encoding failed (%s). Falling back to CPU.", exc)
            model = get_embedding_model(force_cpu=True)
            embeddings = model.encode(texts)
        else:
            raise
    return np.asarray(embeddings, dtype="float32")


def generate_embeddings(chunks: list[str]) -> np.ndarray:
    """Generate float32 embeddings for text chunks using GPU when available with CPU fallback."""
    if not chunks:
        return np.empty((0, 0), dtype="float32")

    return _encode_texts(list(chunks))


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
) -> list[dict]:
    """Retrieve the top-k most similar chunks from FAISS, handling small indices safely."""
    if not query or not query.strip() or not chunks or index is None or index.ntotal <= 0:
        return []

    effective_k = min(max(1, top_k), len(chunks), int(index.ntotal))
    query_embedding = _encode_texts([query])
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
