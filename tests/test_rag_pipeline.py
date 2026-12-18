import numpy as np
import pytest

from ai import rag


def test_extract_text_from_pdf_valid(tmp_path, sample_pdf_bytes):
    pdf_file = tmp_path / "sample.pdf"
    pdf_file.write_bytes(sample_pdf_bytes)

    extracted = rag.extract_text_from_pdf(pdf_file)
    assert "Neural networks" in extracted
    assert "gradient descent" in extracted


def test_extract_text_from_pdf_invalid_and_empty(tmp_path):
    empty_file = tmp_path / "empty.pdf"
    empty_file.write_bytes(b"")
    with pytest.raises(ValueError, match="empty"):
        rag.extract_text_from_pdf(empty_file)

    corrupt_file = tmp_path / "corrupt.pdf"
    corrupt_file.write_bytes(b"%PDF-1.4\ncorrupted-binary-stream")
    with pytest.raises(ValueError, match="Unable to read PDF"):
        rag.extract_text_from_pdf(corrupt_file)


def test_clean_text_normalizes_whitespace_and_hyphenation():
    raw = "Deep learn-\ning\x00   is   powerful.\r\n\r\nSecond   paragraph\t\there."
    cleaned = rag.clean_text(raw)

    assert "\x00" not in cleaned
    assert "Deep learning is powerful." in cleaned
    assert "\n\nSecond paragraph here." in cleaned


def test_generate_embeddings_uses_model_and_falls_back_to_cpu(monkeypatch):
    calls = []

    class FakeModel:
        def __init__(self, device):
            self.device = device

        def encode(self, texts):
            calls.append(self.device)
            if self.device == "cuda":
                raise RuntimeError("CUDA out of memory")
            return np.ones((len(texts), 8), dtype="float32")

    monkeypatch.setattr(rag, "_active_device", "cuda")
    monkeypatch.setattr(
        rag,
        "get_embedding_model",
        lambda force_cpu=False: FakeModel("cpu" if force_cpu else "cuda"),
    )

    embeddings = rag.generate_embeddings(["chunk one", "chunk two"])
    assert embeddings.shape == (2, 8)
    assert embeddings.dtype == np.float32
    assert calls == ["cuda", "cpu"]
    assert rag.generate_embeddings([]).shape == (0, 0)


def test_faiss_indexing_and_retrieval_handles_small_index(monkeypatch):
    vectors = np.array(
        [
            [1.0, 0.0, 0.0, 0.0],
            [0.0, 1.0, 0.0, 0.0],
        ],
        dtype="float32",
    )
    index = rag.create_faiss_index(vectors)
    assert index.ntotal == 2

    chunks = [
        {"chunk_id": 0, "document": "doc.pdf", "section": "Intro", "subsection": None, "content": "Alpha topic"},
        {"chunk_id": 1, "document": "doc.pdf", "section": "Methods", "subsection": "Sub", "content": "Beta topic"},
    ]

    monkeypatch.setattr(
        rag,
        "_encode_texts",
        lambda texts: np.array([[0.95, 0.05, 0.0, 0.0]], dtype="float32"),
    )

    # Request top_k=5 on an index with only 2 items — must NOT duplicate via -1 index
    results = rag.search_similar_chunks("Alpha", chunks, index, top_k=5)
    assert len(results) == 2
    assert results[0]["content"] == "Alpha topic"
    assert results[1]["subsection"] == "Sub"
    assert results[0]["score"] is not None
