import subprocess
import sys

from fastapi.testclient import TestClient

from app import create_app
from core.config import settings
from features.notes.router import get_notes_service
from features.notes.service import NotesService
from features.resume.router import get_resume_service
from features.resume.service import ResumeService


def test_importing_resume_or_notes_does_not_initialize_study_or_torch():
    for module_name in ["features.resume.router", "features.notes.router"]:
        code = (
            "import sys; sys.path.insert(0, 'backend'); "
            f"import {module_name}; "
            "assert 'features.study' not in sys.modules, 'study imported unexpectedly'; "
            "assert 'faiss' not in sys.modules, 'faiss imported unexpectedly'; "
            "assert 'torch' not in sys.modules, 'torch imported unexpectedly'"
        )
        result = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=False)
        assert result.returncode == 0, result.stderr


def test_frontend_pages_health_resume_and_notes_endpoints(tmp_path, sample_pdf_bytes):
    app = create_app()
    app.dependency_overrides[get_resume_service] = lambda: ResumeService(uploads_dir=tmp_path / "resume_uploads")
    app.dependency_overrides[get_notes_service] = lambda: NotesService(exports_dir=tmp_path / "note_exports")

    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        for route in ["/", "/study", "/resume", "/notes"]:
            resp = client.get(route)
            assert resp.status_code == 200
            assert "/static/css/style.css" in resp.text
            assert "/static/js/app.js" in resp.text

        css_resp = client.get("/static/css/style.css")
        assert css_resp.status_code == 200
        assert "text/css" in css_resp.headers.get("content-type", "")

        js_resp = client.get("/static/js/app.js")
        assert js_resp.status_code == 200
        assert "javascript" in js_resp.headers.get("content-type", "")

        assert settings.frontend_dir.name == "frontend"
        assert settings.templates_dir.is_dir()
        assert settings.static_dir.is_dir()
        assert settings.storage_dir.name == "data"

        # Resume upload validation + path traversal sanitization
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

        # Honest incomplete status preserved in ResumeService & NotesService
        match = ResumeService.analyze_match("Python dev", "FastAPI role")
        assert match["implemented"] is False

        preview = NotesService.generate_note_preview("Sample text")
        assert preview["implemented"] is False

        notes_status = client.get("/api/notes/status")
        assert notes_status.status_code == 200
        assert notes_status.json()["implemented"] is False

        export_note = client.post(
            "/api/notes/export-pdf",
            json={"title": "My Study Note", "content": "Line 1\nLine 2"},
        )
        assert export_note.status_code == 200
        assert export_note.content.startswith(b"%PDF-")
