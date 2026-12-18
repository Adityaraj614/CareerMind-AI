import numpy as np

from features.study.prompts import normalize_beginner_guide, normalize_exam_notes
from features.study.rag import build_retrieval_query, create_faiss_index, search_similar_chunks


def test_faiss_indexing_and_retrieval_handles_small_index(fake_embeddings):
    vectors = np.array(
        [
            [1.0, 0.0, 0.0, 0.0],
            [0.0, 1.0, 0.0, 0.0],
        ],
        dtype="float32",
    )
    index = create_faiss_index(vectors)
    assert index.ntotal == 2

    chunks = [
        {"chunk_id": 0, "document": "doc.pdf", "section": "Intro", "subsection": None, "content": "Alpha topic"},
        {"chunk_id": 1, "document": "doc.pdf", "section": "Methods", "subsection": "Sub", "content": "Beta topic"},
    ]

    fake_embeddings.encode = lambda texts: np.array([[0.95, 0.05, 0.0, 0.0]], dtype="float32")
    results = search_similar_chunks("Alpha", chunks, index, top_k=5, embedding_service=fake_embeddings)
    assert len(results) == 2
    assert results[0]["content"] == "Alpha topic"
    assert results[1]["subsection"] == "Sub"
    assert results[0]["score"] is not None


def test_follow_up_query_enrichment():
    history = [
        {"role": "user", "content": "What is gradient descent?"},
        {"role": "assistant", "content": "An optimization algorithm."},
    ]
    enriched = build_retrieval_query("Explain it simply", history)
    assert "gradient descent" in enriched.lower()

    non_followup = build_retrieval_query(
        "Describe convolutional neural networks and pooling layers in detail across image datasets",
        history,
    )
    assert non_followup == "Describe convolutional neural networks and pooling layers in detail across image datasets"


def test_study_normalizers():
    notes = normalize_exam_notes({
        "estimated_revision_minutes": 8,
        "important_topics": [{"title": "SGD", "explanation": "Optimizer", "points": ["A", "B"], "example": "Reg"}],
        "practice_questions": {"three_mark": ["Q1"]},
        "key_concepts": [{"term": "LR", "definition": "Step size"}],
        "revision_checklist": ["Review formulas"],
    })
    assert notes["estimated_revision_minutes"] == 8
    assert notes["revision_checklist"][0]["text"] == "Review formulas"

    guide = normalize_beginner_guide({
        "topic": "Gradient Descent",
        "how_it_works": [{"title": "Measure slope", "description": "Check gradient"}],
        "takeaways": ["Follow slope"],
    })
    assert guide["topic"] == "Gradient Descent"
    assert guide["how_it_works"][0]["label"] == "Step 1"
