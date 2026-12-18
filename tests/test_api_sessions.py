import json
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
import numpy as np

import app as app_module
from ai import llm


def _mock_rag_and_llm(monkeypatch, answer_text="Mocked grounded answer."):
    def fake_embeddings(texts):
        return np.array([[float(i + 1), 0.5, 0.25, 0.1] for i, _ in enumerate(texts)], dtype="float32")

    monkeypatch.setattr(app_module, "generate_embeddings", fake_embeddings)
    monkeypatch.setattr(
        app_module,
        "search_similar_chunks",
        lambda query, chunks, index, top_k=5: [
            {
                "chunk_id": 0,
                "document": "notes.pdf",
                "section": "Neural Networks",
                "subsection": "Backprop",
                "content": chunks[0]["content"] if isinstance(chunks[0], dict) else chunks[0],
                "score": 0.1,
            }
        ],
    )
    monkeypatch.setattr(app_module, "generate_rag_response", lambda q, ctx, chat_history=None: answer_text)


def test_health_and_pages(isolated_storage):
    with TestClient(app_module.app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        for route in ["/", "/study", "/resume", "/notes"]:
            resp = client.get(route)
            assert resp.status_code == 200


def test_upload_invalid_pdfs_rejected(isolated_storage):
    with TestClient(app_module.app) as client:
        # Non-PDF extension
        resp = client.post(
            "/upload-study-pdf",
            files={"file": ("notes.txt", b"hello", "text/plain")},
            data={"mode": "basic"},
        )
        assert resp.status_code == 400
        assert "error" in resp.json()

        # Fake PDF signature
        resp_sig = client.post(
            "/upload-study-pdf",
            files={"file": ("fake.pdf", b"NOT A REAL PDF", "application/pdf")},
            data={"mode": "basic"},
        )
        assert resp_sig.status_code == 400
        assert "signature" in resp_sig.json()["error"].lower()

        # Invalid chunking mode
        resp_mode = client.post(
            "/upload-study-pdf",
            files={"file": ("doc.pdf", b"%PDF-1.4\n...", "application/pdf")},
            data={"mode": "ultra"},
        )
        assert resp_mode.status_code == 400


def test_session_lifecycle_persistence_isolation_and_history(isolated_storage, sample_pdf_bytes, monkeypatch):
    _mock_rag_and_llm(monkeypatch)
    captured_histories = []

    def fake_rag_with_history(question, context, chat_history=None):
        captured_histories.append(list(chat_history or []))
        return f"Answer to: {question}"

    monkeypatch.setattr(app_module, "generate_rag_response", fake_rag_with_history)

    with TestClient(app_module.app) as client:
        # Upload session A
        upload_a = client.post(
            "/upload-study-pdf",
            files={"file": ("ml_notes.pdf", sample_pdf_bytes, "application/pdf")},
            data={"mode": "high"},
        )
        assert upload_a.status_code == 200
        session_a = upload_a.json()["session_id"]

        # Verify persisted files in session directory
        session_dir = Path(app_module.SESSIONS_DIR) / session_a
        assert (session_dir / "metadata.json").is_file()
        assert (session_dir / "chunks.json").is_file()
        assert (session_dir / "faiss.index").is_file()
        assert (session_dir / "source.pdf").is_file()

        # Session isolation: /session-metadata without session_id must NOT leak session_a
        anon_meta = client.get("/session-metadata")
        assert anon_meta.status_code == 200
        assert anon_meta.json()["exists"] is False

        # Valid session metadata works
        meta_a = client.get("/session-metadata", params={"session_id": session_a})
        assert meta_a.json()["exists"] is True
        assert meta_a.json()["metadata"]["filename"] == "ml_notes.pdf"

        # Turn 1 Q&A
        q1 = client.post("/ask-question", json={"question": "What is neural network learning?", "session_id": session_a})
        assert q1.status_code == 200
        assert q1.json()["answer"] == "Answer to: What is neural network learning?"
        assert captured_histories[0] == []

        # Turn 2 follow-up Q&A receives turn 1 in chat_history
        q2 = client.post("/ask-question", json={"question": "Explain it in more detail", "session_id": session_a})
        assert q2.status_code == 200
        assert len(captured_histories[1]) == 2
        assert captured_histories[1][0]["role"] == "user"
        assert captured_histories[1][1]["role"] == "assistant"

        # Persisted chat history check
        hist = client.get("/chat-history", params={"session_id": session_a})
        assert hist.json()["exists"] is True
        assert len(hist.json()["history"]) == 4

        # Delete session
        deleted = client.delete(f"/sessions/{session_a}")
        assert deleted.status_code == 200
        assert deleted.json()["deleted"] is True
        assert not session_dir.exists()


def test_summary_exam_notes_beginner_and_api_errors(isolated_storage, sample_pdf_bytes, monkeypatch):
    _mock_rag_and_llm(monkeypatch)
    monkeypatch.setattr(app_module, "generate_summary", lambda ctx: "## Overview\nNeural networks learn from data.")
    monkeypatch.setattr(
        app_module,
        "generate_exam_notes",
        lambda ctx: json.dumps({
            "estimated_revision_minutes": 10,
            "important_topics": [{"title": "Backprop", "explanation": "Chain rule", "points": ["A", "B", "C"], "example": "MLP"}],
            "practice_questions": {"three_mark": ["Q1"], "five_mark": ["Q2"], "long": ["Q3"]},
            "key_concepts": [{"term": "Epoch", "definition": "One full pass"}],
            "revision_checklist": [{"text": "Revise backprop", "completed": False}],
        }),
    )
    monkeypatch.setattr(
        app_module,
        "generate_beginner_mode",
        lambda ctx: json.dumps({
            "topic": "Neural Networks",
            "learning_level": "Beginner",
            "estimated_learning_minutes": 12,
            "difficulty": "Easy",
            "simplified_explanation": {"title": "Basics", "paragraphs": ["Simple explanation."], "analogy": "Like adjusting knobs"},
            "how_it_works": [{"label": "Step 1", "title": "Predict", "description": "Guess output."}],
            "examples": [{"title": "Sorting", "description": "Photo tagging."}],
            "takeaways": ["Iterative learning"],
            "learned": ["Core idea"],
        }),
    )

    with TestClient(app_module.app) as client:
        upload = client.post(
            "/upload-study-pdf",
            files={"file": ("study.pdf", sample_pdf_bytes, "application/pdf")},
            data={"mode": "medium"},
        )
        session_id = upload.json()["session_id"]

        summary_resp = client.post("/generate-summary", json={"session_id": session_id})
        assert summary_resp.status_code == 200
        assert "Neural networks" in summary_resp.json()["summary"]

        exam_resp = client.post("/generate-exam-notes", json={"session_id": session_id})
        assert exam_resp.status_code == 200
        assert exam_resp.json()["notes"]["important_topics"][0]["title"] == "Backprop"

        beginner_resp = client.post("/generate-beginner-mode", json={"session_id": session_id})
        assert beginner_resp.status_code == 200
        assert beginner_resp.json()["guide"]["topic"] == "Neural Networks"

        # Text export endpoint works for cached items
        export_resp = client.get("/export-session/exam_notes", params={"session_id": session_id, "format": "txt"})
        assert export_resp.status_code == 200
        assert "Backprop" in export_resp.text

        # Upstream LLM error returns safe 503 without exposing secrets
        monkeypatch.setattr(
            app_module,
            "generate_rag_response",
            lambda q, ctx, chat_history=None: (_ for _ in ()).throw(llm.LLMProviderError("secret-key-leak-check")),
        )
        err_resp = client.post("/ask-question", json={"question": "Test?", "session_id": session_id})
        assert err_resp.status_code == 503
        assert "secret-key-leak-check" not in err_resp.text
        assert "error" in err_resp.json()


def test_follow_up_query_enrichment_pdf_export_and_resume_upload_security(isolated_storage, sample_pdf_bytes):
    history = [
        {"role": "user", "content": "What is gradient descent?"},
        {"role": "assistant", "content": "An optimization algorithm."},
    ]
    enriched = app_module.build_retrieval_query("Explain it simply", history)
    assert "gradient descent" in enriched.lower()

    non_followup = app_module.build_retrieval_query(
        "Describe convolutional neural networks and pooling layers in detail across image datasets",
        history,
    )
    assert non_followup == "Describe convolutional neural networks and pooling layers in detail across image datasets"

    # ReportLab PDF export
    pdf_out = isolated_storage / "exports" / "test_export.pdf"
    result_path = app_module.export_text_to_pdf("Line 1\nLine 2", pdf_out, title="Test Notes")
    assert result_path.is_file()
    assert result_path.read_bytes().startswith(b"%PDF-")

    with TestClient(app_module.app) as client:
        # Path traversal filename gets sanitized to basename and invalid PDF rejected
        bad_resume = client.post(
            "/upload-resume-pdf",
            files={"file": ("../../evil.txt", b"bad", "text/plain")},
        )
        assert bad_resume.status_code == 400

        good_resume = client.post(
            "/upload-resume-pdf",
            files={"file": ("../../my_resume.pdf", sample_pdf_bytes, "application/pdf")},
        )
        assert good_resume.status_code == 200
        assert good_resume.json()["filename"] == "my_resume.pdf"

