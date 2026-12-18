import pytest

from ai.chunking.basic_chunker import basic_chunking
from ai.chunking.high_chunker import high_chunking
from ai.chunking.medium_chunker import medium_chunking


def test_basic_chunking_fixed_size_and_overlap():
    text = "A" * 500 + "B" * 500
    chunks = basic_chunking(text, chunk_size=500, overlap=50)

    assert len(chunks) == 3
    assert len(chunks[0]) == 500
    # Overlap region from chunk 0 tail appears at start of chunk 1
    assert chunks[1][:50] == chunks[0][-50:]


def test_basic_chunking_empty_and_invalid():
    assert basic_chunking("") == []
    assert basic_chunking("   \n  ") == []
    with pytest.raises(ValueError):
        basic_chunking("hello", chunk_size=0)


def test_medium_chunking_paragraphs_and_zero_overlap():
    text = (
        "First paragraph explains supervised learning.\n\n"
        "Second paragraph covers classification.\n\n"
        "Third paragraph covers regression."
    )
    chunks = medium_chunking(text, max_chunk_size=75, overlap_sections=0)

    assert len(chunks) >= 2
    assert all(chunk.strip() for chunk in chunks)
    # Zero overlap should not duplicate identical single-paragraph chunks
    assert len(set(chunks)) == len(chunks)


def test_medium_chunking_splits_oversized_paragraph_without_empty_chunk():
    long_paragraph = " ".join(f"Sentence {i} explains backpropagation." for i in range(40))
    chunks = medium_chunking(long_paragraph, max_chunk_size=200, overlap_sections=1)

    assert len(chunks) > 1
    assert all(chunk.strip() != "" for chunk in chunks)
    assert all(len(chunk) <= 220 for chunk in chunks)


def test_high_chunking_headings_subsections_and_topic_splits():
    text = (
        "# Neural Networks\n"
        "Neural networks consist of interconnected layers of weights and biases. "
        "Training adjusts weights using gradient descent and backpropagation.\n\n"
        "## Activation Functions\n"
        "ReLU introduces non-linearity by clamping negative values to zero. "
        "Sigmoid squashes activations between zero and one.\n\n"
        "# Cloud Deployment\n"
        "Docker containers package application code and dependencies reliably. "
        "Kubernetes orchestrates container scaling across worker nodes."
    )
    chunks = high_chunking(text, document_name="study.pdf", max_chunk_size=400, min_chunk_size=80)

    assert len(chunks) >= 3
    for idx, chunk in enumerate(chunks):
        assert chunk["chunk_id"] == idx
        assert chunk["document"] == "study.pdf"
        assert "section" in chunk
        assert "subsection" in chunk
        assert chunk["content"].strip()
        assert len(chunk["content"]) <= 400

    sections = {c["section"] for c in chunks}
    subsections = {c["subsection"] for c in chunks if c["subsection"]}
    assert "Neural Networks" in sections
    assert "Cloud Deployment" in sections
    assert "Activation Functions" in subsections


def test_high_chunking_empty():
    assert high_chunking("") == []
