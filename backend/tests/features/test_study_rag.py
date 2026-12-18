from datetime import timedelta
import json
import uuid

import numpy as np

from core.ai.client import AIClient
from core.ai.parsers import parse_json_response
from core.ai.prompts import format_chat_history
from core.ai.providers.base import BaseLLMProvider
from core.ai.types import LLMRequest, LLMResponse
from features.study.prompts import (
    BEGINNER_MODE_PROMPT,
    BEGINNER_MODE_TASK_CONFIG,
    EXAM_NOTES_PROMPT,
    EXAM_NOTES_TASK_CONFIG,
    RAG_PROMPT,
    RAG_TASK_CONFIG,
    SUMMARY_PROMPT,
    SUMMARY_TASK_CONFIG,
    normalize_beginner_guide,
    normalize_exam_notes,
)
from features.study.rag import build_retrieval_query, create_faiss_index, search_similar_chunks
from features.study.repository import StudySessionRepository


class _QueueProvider(BaseLLMProvider):
    name = "queue"

    def __init__(self, responses: list[str]):
        self.responses = list(responses)
        self.requests: list[LLMRequest] = []

    def is_configured(self) -> bool:
        return True

    def generate(self, request: LLMRequest) -> LLMResponse:
        self.requests.append(request)
        return LLMResponse(content=self.responses.pop(0), provider=self.name, model="mock")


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


def test_study_prompts_conversation_history_and_normalizers():
    provider = _QueueProvider([
        "Backpropagation computes gradients layer by layer.",
        "Concise summary text.",
        '```json\n{"estimated_revision_minutes": 8, "important_topics": [{"title": "SGD", "explanation": "Iterative optimizer", "points": ["Step size", "Gradients", "Convergence"], "example": "Linear regression"}], "practice_questions": {"three_mark": ["Define SGD"], "five_mark": ["Explain SGD"], "long": ["Compare GD and SGD"]}, "key_concepts": [{"term": "Learning Rate", "definition": "Step multiplier"}], "revision_checklist": ["Review formulas"]}\n```',
        '{"topic": "Gradient Descent", "learning_level": "Beginner", "estimated_learning_minutes": 10, "difficulty": "Easy", "simplified_explanation": {"title": "What is it?", "paragraphs": ["A way to minimize error."], "analogy": "Walking downhill in fog"}, "how_it_works": [{"label": "Step 1", "title": "Measure slope", "description": "Check direction."}], "examples": [{"title": "Hill", "description": "Step down."}], "takeaways": ["Follow slope"], "learned": ["Core intuition"]}',
    ])
    ai_client = AIClient(default_provider="queue", providers={"queue": provider})

    history = [
        {"role": "user", "content": "What is backpropagation?"},
        {"role": "assistant", "content": "It is an algorithm to train neural networks."},
    ]
    rag_messages = RAG_PROMPT.build_messages(
        history=format_chat_history(history),
        context="Backpropagation applies the chain rule from output to input layers.",
        question="Explain how it works.",
    )
    answer = ai_client.generate_text(rag_messages, RAG_TASK_CONFIG)
    assert "gradients" in answer
    sent = [m.to_dict() for m in provider.requests[0].messages]
    assert sent[0]["role"] == "system"
    assert sent[1] == history[0]
    assert sent[2] == history[1]
    assert "DOCUMENT CONTEXT" in sent[3]["content"]
    assert "Explain how it works." in sent[3]["content"]

    summary = ai_client.generate_text(SUMMARY_PROMPT.build_messages(context="Sample context"), SUMMARY_TASK_CONFIG)
    assert summary == "Concise summary text."

    raw_exam = ai_client.generate_text(EXAM_NOTES_PROMPT.build_messages(context="Sample context"), EXAM_NOTES_TASK_CONFIG)
    notes = normalize_exam_notes(parse_json_response(raw_exam))
    assert notes["estimated_revision_minutes"] == 8
    assert notes["important_topics"][0]["title"] == "SGD"
    assert notes["revision_checklist"][0]["text"] == "Review formulas"

    raw_beginner = ai_client.generate_text(
        BEGINNER_MODE_PROMPT.build_messages(context="Sample context"),
        BEGINNER_MODE_TASK_CONFIG,
    )
    guide = normalize_beginner_guide(parse_json_response(raw_beginner))
    assert guide["topic"] == "Gradient Descent"
    assert guide["how_it_works"][0]["title"] == "Measure slope"


def test_study_repository_persistence_reload_and_expiry(tmp_path):
    sessions_dir = tmp_path / "sessions"
    repo_writer = StudySessionRepository(sessions_dir=sessions_dir, expiry_hours=2)

    vectors = np.array([[1.0, 0.0], [0.0, 1.0]], dtype="float32")
    index = create_faiss_index(vectors)
    active_id = str(uuid.uuid4())
    repo_writer.create_session(
        session_id=active_id,
        filename="persisted.pdf",
        processing_mode="basic",
        chunk_count=2,
        strategy="Fixed-size overlap chunking",
        embedding_dimension=2,
        preview="Preview",
        chunks=["chunk 1", "chunk 2"],
        faiss_index=index,
    )
    repo_writer.save_chat_history(active_id, [{"role": "user", "content": "Hi"}])

    # A brand new repository instance must reload persisted session artifacts from disk
    repo_reader = StudySessionRepository(sessions_dir=sessions_dir, expiry_hours=2)
    assert repo_reader.load_metadata(active_id)["filename"] == "persisted.pdf"
    assert repo_reader.load_chunks(active_id) == ["chunk 1", "chunk 2"]
    assert repo_reader.load_faiss_index(active_id).ntotal == 2
    assert repo_reader.load_chat_history(active_id) == [{"role": "user", "content": "Hi"}]

    # Create an expired session and verify cleanup removes only the expired one
    expired_id = str(uuid.uuid4())
    repo_writer.create_session(
        session_id=expired_id,
        filename="old.pdf",
        processing_mode="basic",
        chunk_count=1,
        strategy="Fixed-size",
        embedding_dimension=2,
        preview="Old",
        chunks=["old"],
        faiss_index=index,
    )
    expired_meta_path = sessions_dir / expired_id / "metadata.json"
    expired_meta = json.loads(expired_meta_path.read_text(encoding="utf-8"))
    expired_meta["created_at"] = (repo_writer.get_utc_now() - timedelta(hours=5)).isoformat()
    expired_meta_path.write_text(json.dumps(expired_meta), encoding="utf-8")

    repo_reader.cleanup_expired_sessions()
    assert repo_reader.load_metadata(expired_id) is None
    assert repo_reader.load_metadata(active_id) is not None
