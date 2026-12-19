import json
from pathlib import Path

from fastapi.testclient import TestClient

from app import create_app
from core.ai.client import AIClient
from core.ai.exceptions import LLMProviderError
from core.ai.providers.base import BaseLLMProvider
from core.ai.types import LLMRequest, LLMResponse
from features.study.repository import StudySessionRepository
from features.study.router import get_study_service
from features.study.service import StudyService


class ScriptedLLMProvider(BaseLLMProvider):
    name = "scripted"

    def __init__(self, handler):
        self._handler = handler
        self.requests: list[LLMRequest] = []

    def is_configured(self) -> bool:
        return True

    def generate(self, request: LLMRequest) -> LLMResponse:
        self.requests.append(request)
        reply = self._handler(request)
        if isinstance(reply, Exception):
            raise reply
        return LLMResponse(content=reply, provider=self.name, model="scripted-model")


def _build_test_client(tmp_path, fake_embeddings, llm_handler):
    app = create_app()
    provider = ScriptedLLMProvider(llm_handler)
    ai_client = AIClient(default_provider="scripted", providers={"scripted": provider})
    repo = StudySessionRepository(sessions_dir=tmp_path / "sessions")
    service = StudyService(
        repository=repo,
        ai_client=ai_client,
        embedding_service=fake_embeddings,
        uploads_dir=tmp_path / "uploads",
        exports_dir=tmp_path / "exports",
    )
    app.dependency_overrides[get_study_service] = lambda: service
    return app, provider, repo


def test_study_api_invalid_pdfs_rejected(tmp_path, fake_embeddings):
    app, _, _ = _build_test_client(tmp_path, fake_embeddings, lambda req: "ok")
    with TestClient(app) as client:
        resp = client.post(
            "/upload-study-pdf",
            files={"file": ("notes.txt", b"hello", "text/plain")},
            data={"mode": "basic"},
        )
        assert resp.status_code == 400
        assert "error" in resp.json()

        resp_sig = client.post(
            "/upload-study-pdf",
            files={"file": ("fake.pdf", b"NOT A REAL PDF", "application/pdf")},
            data={"mode": "basic"},
        )
        assert resp_sig.status_code == 400
        assert "signature" in resp_sig.json()["error"].lower()

        resp_mode = client.post(
            "/upload-study-pdf",
            files={"file": ("doc.pdf", b"%PDF-1.4\n...", "application/pdf")},
            data={"mode": "ultra"},
        )
        assert resp_mode.status_code == 400


def test_study_session_lifecycle_persistence_isolation_and_history(tmp_path, fake_embeddings, sample_pdf_bytes):
    def handler(req: LLMRequest) -> str:
        last_user = req.messages[-1].content
        return f"Answer ({len(req.messages)} msgs): {last_user.splitlines()[-3]}"

    app, provider, repo = _build_test_client(tmp_path, fake_embeddings, handler)

    with TestClient(app) as client:
        upload_a = client.post(
            "/upload-study-pdf",
            files={"file": ("ml_notes.pdf", sample_pdf_bytes, "application/pdf")},
            data={"mode": "high"},
        )
        assert upload_a.status_code == 200
        session_a = upload_a.json()["session_id"]

        session_dir = repo.sessions_dir / session_a
        assert (session_dir / "metadata.json").is_file()
        assert (session_dir / "chunks.json").is_file()
        assert (session_dir / "faiss.index").is_file()
        assert (session_dir / "source.pdf").is_file()

        # Session isolation: anonymous metadata check does not leak session_a
        anon_meta = client.get("/session-metadata")
        assert anon_meta.status_code == 200
        assert anon_meta.json()["exists"] is False

        meta_a = client.get("/session-metadata", params={"session_id": session_a})
        assert meta_a.json()["exists"] is True
        assert meta_a.json()["metadata"]["filename"] == "ml_notes.pdf"

        # Turn 1 Q&A
        q1 = client.post("/ask-question", json={"question": "What is neural network learning?", "session_id": session_a})
        assert q1.status_code == 200
        assert len(provider.requests[0].messages) == 2  # system + user

        # Turn 2 follow-up Q&A receives turn 1 history in messages
        q2 = client.post("/ask-question", json={"question": "Explain it simply", "session_id": session_a})
        assert q2.status_code == 200
        assert len(provider.requests[1].messages) == 4  # system + user + assistant + user
        assert provider.requests[1].messages[1].content == "What is neural network learning?"

        hist = client.get("/chat-history", params={"session_id": session_a})
        assert hist.json()["exists"] is True
        assert len(hist.json()["history"]) == 4

        sessions_list = client.get("/sessions")
        assert sessions_list.status_code == 200
        assert any(s["session_id"] == session_a for s in sessions_list.json()["sessions"])

        deleted = client.delete(f"/sessions/{session_a}")
        assert deleted.status_code == 200
        assert deleted.json()["deleted"] is True
        assert not Path(session_dir).exists()


def test_study_summary_exam_beginner_export_and_error_handling(tmp_path, fake_embeddings, sample_pdf_bytes):
    fail_mode = {"fail": False}

    def handler(req: LLMRequest) -> str:
        if fail_mode["fail"]:
            raise LLMProviderError("secret-key-leak-check")
        prompt = req.messages[-1].content
        if "exam revision notes" in prompt:
            return json.dumps({
                "estimated_revision_minutes": 10,
                "important_topics": [{"title": "Backprop", "explanation": "Chain rule", "points": ["A", "B", "C"], "example": "MLP"}],
                "practice_questions": {"three_mark": ["Q1"], "five_mark": ["Q2"], "long": ["Q3"]},
                "key_concepts": [{"term": "Epoch", "definition": "One full pass"}],
                "revision_checklist": [{"text": "Revise backprop", "completed": False}],
            })
        if "beginner students" in prompt:
            return json.dumps({
                "topic": "Neural Networks",
                "learning_level": "Beginner",
                "estimated_learning_minutes": 12,
                "difficulty": "Easy",
                "simplified_explanation": {"title": "Basics", "paragraphs": ["Simple explanation."], "analogy": "Like adjusting knobs"},
                "how_it_works": [{"label": "Step 1", "title": "Predict", "description": "Guess output."}],
                "examples": [{"title": "Sorting", "description": "Photo tagging."}],
                "takeaways": ["Iterative learning"],
                "learned": ["Core idea"],
            })
        return "## Overview\nNeural networks learn from data."

    app, _, _ = _build_test_client(tmp_path, fake_embeddings, handler)

    with TestClient(app) as client:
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

        cache_resp = client.get("/session-cache/summary", params={"session_id": session_id})
        assert cache_resp.status_code == 200
        assert cache_resp.json()["exists"] is True

        export_txt = client.get("/export-session/exam_notes", params={"session_id": session_id, "format": "txt"})
        assert export_txt.status_code == 200
        assert "Backprop" in export_txt.text

        export_pdf = client.get("/export-session/summary", params={"session_id": session_id, "format": "pdf"})
        assert export_pdf.status_code == 200
        assert export_pdf.content.startswith(b"%PDF-")

        # Upstream error returns 503 safely without leaking internal messages
        fail_mode["fail"] = True
        err_resp = client.post("/ask-question", json={"question": "Test?", "session_id": session_id})
        assert err_resp.status_code == 503
        assert "secret-key-leak-check" not in err_resp.text
        assert "error" in err_resp.json()


def test_study_hierarchical_summary_exam_beginner_51_chunks(tmp_path, fake_embeddings, monkeypatch):
    from dataclasses import replace

    from core.config import settings as app_settings
    import features.study.service as study_service_module

    monkeypatch.setattr(study_service_module, "settings", replace(app_settings, max_context_chars=3000))

    section_calls = []

    def handler(req: LLMRequest) -> str:
        prompt = req.messages[-1].content
        if "STRUCTURED SEGMENT NOTES" in prompt:
            section_calls.append(prompt)
            return f"Synthesized segment {len(section_calls)} key definitions and concepts."
        if "exam revision notes" in prompt:
            return json.dumps({
                "estimated_revision_minutes": 18,
                "important_topics": [
                    {
                        "title": "Distributed Consensus",
                        "explanation": "Explains agreement across nodes.",
                        "points": ["Safety", "Liveness", "Quorum"],
                        "example": "Raft leader election",
                    }
                ],
                "practice_questions": {"three_mark": ["Define quorum"], "five_mark": ["Explain Raft"], "long": ["Compare Paxos and Raft"]},
                "key_concepts": [{"term": "Quorum", "definition": "Minimum majority required for agreement."}],
                "revision_checklist": [{"text": "Review Raft stages", "completed": False}],
            })
        if "beginner students" in prompt:
            return json.dumps({
                "topic": "Distributed Systems",
                "learning_level": "Beginner",
                "estimated_learning_minutes": 14,
                "difficulty": "Easy -> Medium",
                "simplified_explanation": {
                    "title": "How computers agree",
                    "paragraphs": ["Nodes vote to pick one leader before storing changes."],
                    "analogy": "Like a committee voting with a majority rule.",
                },
                "how_it_works": [{"label": "Step 1", "title": "Elect leader", "description": "Nodes vote cleanly."}],
                "examples": [{"title": "Team vote", "description": "Majority settles ties."}],
                "takeaways": ["Quorum prevents split decisions"],
                "learned": ["Basic consensus flow"],
            })
        return "## Document Overview\n\n| Concept | Summary |\n| --- | --- |\n| Consensus | Agreement across all 51 chunks |"

    app, _, repo = _build_test_client(tmp_path, fake_embeddings, handler)
    session_id = "11111111-1111-4111-8111-111111111111"
    chunks = [
        f"Chunk {idx}: Distributed consensus algorithms preserve state machine safety across replicas number {idx}. " * 3
        for idx in range(51)
    ]
    import numpy as np
    from features.study.rag import create_faiss_index

    repo.create_session(
        session_id=session_id,
        filename="large_51_chunks.pdf",
        processing_mode="medium",
        chunk_count=51,
        strategy="Paragraph-aware semantic chunking",
        embedding_dimension=4,
        preview=chunks[0][:120],
        chunks=chunks,
        faiss_index=create_faiss_index(np.ones((51, 4), dtype="float32")),
    )

    with TestClient(app) as client:
        summary_resp = client.post("/generate-summary", json={"session_id": session_id})
        assert summary_resp.status_code == 200
        assert "| Concept | Summary |" in summary_resp.json()["summary"]
        assert len(section_calls) > 1
        assert repo.load_document_synthesis(session_id) is not None

        prior_section_calls = len(section_calls)
        exam_resp = client.post("/generate-exam-notes", json={"session_id": session_id})
        assert exam_resp.status_code == 200
        assert exam_resp.json()["notes"]["important_topics"][0]["title"] == "Distributed Consensus"
        # Reuses cached hierarchical document synthesis across study tools
        assert len(section_calls) == prior_section_calls

        beginner_resp = client.post("/generate-beginner-mode", json={"session_id": session_id})
        assert beginner_resp.status_code == 200
        assert beginner_resp.json()["guide"]["topic"] == "Distributed Systems"


def test_study_empty_ai_outputs_not_cached_and_return_errors(tmp_path, fake_embeddings, sample_pdf_bytes):
    mode = {"empty": True}

    def handler(req: LLMRequest) -> str:
        prompt = req.messages[-1].content
        if mode["empty"]:
            if "exam revision notes" in prompt or "beginner students" in prompt:
                return "{}"
            return "   "
        if "exam revision notes" in prompt:
            return json.dumps({
                "important_topics": [{"title": "Recovered Topic", "explanation": "Ok", "points": ["A"], "example": "Ex"}],
                "practice_questions": {"three_mark": ["Q1"], "five_mark": [], "long": []},
                "key_concepts": [{"term": "Term", "definition": "Def"}],
                "revision_checklist": ["Check"],
            })
        if "beginner students" in prompt:
            return json.dumps({
                "topic": "Recovered Guide",
                "simplified_explanation": {"title": "Intro", "paragraphs": ["Clear paragraph."], "analogy": "Analogy"},
                "how_it_works": [{"label": "Step 1", "title": "Start", "description": "Read"}],
                "examples": [{"title": "Ex", "description": "Desc"}],
                "takeaways": ["Key point"],
                "learned": ["Learned"],
            })
        return "## Recovered Summary\nClear summary."

    app, _, repo = _build_test_client(tmp_path, fake_embeddings, handler)
    with TestClient(app) as client:
        upload = client.post(
            "/upload-study-pdf",
            files={"file": ("study.pdf", sample_pdf_bytes, "application/pdf")},
            data={"mode": "basic"},
        )
        session_id = upload.json()["session_id"]

        assert client.post("/generate-summary", json={"session_id": session_id}).status_code == 502
        assert client.post("/generate-exam-notes", json={"session_id": session_id}).status_code == 502
        assert client.post("/generate-beginner-mode", json={"session_id": session_id}).status_code == 502

        assert client.get("/session-cache/summary", params={"session_id": session_id}).json()["exists"] is False
        assert client.get("/session-cache/exam_notes", params={"session_id": session_id}).json()["exists"] is False
        assert client.get("/session-cache/beginner_mode", params={"session_id": session_id}).json()["exists"] is False

        # Seed legacy empty caches on disk and verify get_session_cache ignores them and generation recovers
        repo.save_cache("summary", {"summary": ""}, session_id)
        repo.save_cache("exam_notes", {"notes": {"important_topics": [], "key_concepts": []}}, session_id)
        repo.save_cache("beginner_mode", {"guide": {"simplified_explanation": {"paragraphs": []}}}, session_id)
        assert client.get("/session-cache/exam_notes", params={"session_id": session_id}).json()["exists"] is False

        mode["empty"] = False
        assert client.post("/generate-summary", json={"session_id": session_id}).status_code == 200
        assert client.post("/generate-exam-notes", json={"session_id": session_id}).status_code == 200
        assert client.post("/generate-beginner-mode", json={"session_id": session_id}).status_code == 200


def test_study_frontend_markdown_table_and_workspace_assets(tmp_path, fake_embeddings):
    app, _, _ = _build_test_client(tmp_path, fake_embeddings, lambda req: "ok")
    with TestClient(app) as client:
        page = client.get("/study")
        assert page.status_code == 200
        assert "app.js?v=7" in page.text
        assert "style.css?v=5" in page.text

        js_resp = client.get("/static/js/app.js")
        assert js_resp.status_code == 200
        assert "markdown-table-wrap" in js_resp.text
        assert "runWorkspaceGeneration" in js_resp.text
        assert "hasValidExamNotes" in js_resp.text
        assert "hasValidBeginnerGuide" in js_resp.text

        css_resp = client.get("/static/css/style.css")
        assert css_resp.status_code == 200
        assert ".markdown-table" in css_resp.text
        assert ".markdown-table-wrap" in css_resp.text
