from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import shutil
import uuid

import faiss

from core.config import settings
from shared.files import is_path_within, read_json_file, write_json_file

SESSION_CACHE_FILES = {
    "summary": "summary.json",
    "exam_notes": "exam_notes.json",
    "beginner_mode": "beginner_mode.json",
}


class StudySessionRepository:
    """Filesystem repository managing isolated UUID-based Study Assistant sessions."""

    def __init__(
        self,
        sessions_dir: str | Path | None = None,
        expiry_hours: int | None = None,
    ):
        self.sessions_dir = Path(sessions_dir or settings.sessions_dir).resolve()
        self.expiry_hours = expiry_hours if expiry_hours is not None else settings.session_expiry_hours

    @staticmethod
    def get_utc_now() -> datetime:
        return datetime.now(timezone.utc)

    @staticmethod
    def parse_created_at(value: str | None) -> datetime | None:
        if not value:
            return None
        try:
            created_at = datetime.fromisoformat(value)
            if created_at.tzinfo is None:
                return created_at.replace(tzinfo=timezone.utc)
            return created_at
        except ValueError:
            return None

    @staticmethod
    def is_valid_session_id(session_id: str | None) -> bool:
        if not session_id or not isinstance(session_id, str):
            return False
        try:
            parsed = uuid.UUID(session_id)
            return str(parsed) == session_id.lower()
        except ValueError:
            return False

    def get_session_path(self, session_id: str | None) -> Path | None:
        if not self.is_valid_session_id(session_id):
            return None
        candidate = (self.sessions_dir / str(session_id)).resolve()
        return candidate if is_path_within(self.sessions_dir, candidate) else None

    def get_session_file_path(self, session_id: str | None, filename: str) -> Path | None:
        session_path = self.get_session_path(session_id)
        if not session_path:
            return None
        return session_path / filename

    def cleanup_expired_sessions(self) -> None:
        if not self.sessions_dir.exists():
            return

        expiry_cutoff = self.get_utc_now() - timedelta(hours=self.expiry_hours)
        for entry in self.sessions_dir.iterdir():
            if not entry.is_dir():
                continue

            metadata = read_json_file(entry / "metadata.json")
            if not isinstance(metadata, dict):
                shutil.rmtree(entry, ignore_errors=True)
                continue

            created_at = self.parse_created_at(metadata.get("created_at"))
            if not created_at or created_at < expiry_cutoff:
                shutil.rmtree(entry, ignore_errors=True)

    def load_metadata(self, session_id: str | None) -> dict | None:
        path = self.get_session_file_path(session_id, "metadata.json")
        if not path:
            return None
        data = read_json_file(path)
        return data if isinstance(data, dict) else None

    def list_sessions(self) -> list[dict]:
        if not self.sessions_dir.exists():
            return []

        sessions = []
        for entry in self.sessions_dir.iterdir():
            if not entry.is_dir():
                continue
            metadata = self.load_metadata(entry.name)
            if not metadata:
                continue
            sessions.append({
                "session_id": metadata.get("session_id"),
                "filename": metadata.get("filename"),
                "processing_mode": metadata.get("processing_mode"),
                "created_at": metadata.get("created_at"),
            })

        return sorted(sessions, key=lambda s: s.get("created_at") or "", reverse=True)

    def create_session(
        self,
        session_id: str,
        filename: str,
        processing_mode: str,
        chunk_count: int,
        strategy: str,
        embedding_dimension: int,
        preview: str,
        chunks: list,
        faiss_index,
        source_upload_path: Path | None = None,
    ) -> dict:
        session_path = self.get_session_path(session_id)
        if not session_path:
            raise ValueError("Invalid session_id")

        session_path.mkdir(parents=True, exist_ok=True)

        persisted_pdf_path = None
        if source_upload_path and source_upload_path.exists():
            persisted_pdf_path = session_path / "source.pdf"
            shutil.move(str(source_upload_path), str(persisted_pdf_path))

        chunks_path = write_json_file(session_path / "chunks.json", chunks)
        faiss_index_path = session_path / "faiss.index"
        faiss.write_index(faiss_index, str(faiss_index_path))

        metadata = {
            "session_id": session_id,
            "filename": filename,
            "processing_mode": processing_mode,
            "chunk_count": chunk_count,
            "strategy": strategy,
            "embedding_dimension": embedding_dimension,
            "preview": preview,
            "chunks_path": str(chunks_path),
            "faiss_index_path": str(faiss_index_path),
            "document_path": str(persisted_pdf_path) if persisted_pdf_path else None,
            "created_at": self.get_utc_now().isoformat(),
        }
        write_json_file(session_path / "metadata.json", metadata)
        return metadata

    def delete_session(self, session_id: str) -> str:
        """Delete a session directory. Returns 'invalid', 'not_found', or 'deleted'."""
        if not self.is_valid_session_id(session_id):
            return "invalid"
        session_path = self.get_session_path(session_id)
        if not session_path:
            return "invalid"
        if not session_path.is_dir():
            return "not_found"
        shutil.rmtree(session_path)
        return "deleted"

    def load_chunks(self, session_id: str | None) -> list | None:
        path = self.get_session_file_path(session_id, "chunks.json")
        if not path:
            return None
        data = read_json_file(path)
        return data if isinstance(data, list) else None

    def load_faiss_index(self, session_id: str | None):
        path = self.get_session_file_path(session_id, "faiss.index")
        if not path or not path.is_file():
            return None
        try:
            return faiss.read_index(str(path))
        except RuntimeError:
            return None

    def load_chat_history(self, session_id: str | None) -> list[dict]:
        path = self.get_session_file_path(session_id, "chat_history.json")
        if not path:
            return []
        history = read_json_file(path, default=[])
        return history if isinstance(history, list) else []

    def save_chat_history(self, session_id: str, history: list[dict]) -> None:
        path = self.get_session_file_path(session_id, "chat_history.json")
        if not path:
            return

        safe_history = []
        for message in history:
            if not isinstance(message, dict):
                continue
            role = message.get("role")
            content = message.get("content")
            if role not in {"user", "assistant"} or not content:
                continue
            safe_history.append({"role": role, "content": str(content)})

        write_json_file(path, safe_history)

    def load_cache(self, cache_name: str, session_id: str | None):
        filename = SESSION_CACHE_FILES.get(cache_name)
        if not filename:
            return None
        path = self.get_session_file_path(session_id, filename)
        if not path:
            return None
        return read_json_file(path)

    def save_cache(self, cache_name: str, data, session_id: str | None) -> None:
        filename = SESSION_CACHE_FILES.get(cache_name)
        if not filename or not self.is_valid_session_id(session_id):
            return
        path = self.get_session_file_path(session_id, filename)
        if path:
            write_json_file(path, data)

    def load_document_synthesis(self, session_id: str | None) -> str | None:
        path = self.get_session_file_path(session_id, "synthesis.json")
        if not path:
            return None
        data = read_json_file(path)
        if isinstance(data, dict):
            synthesis = str(data.get("synthesis") or "").strip()
            return synthesis or None
        return None

    def save_document_synthesis(self, session_id: str | None, synthesis: str) -> None:
        if not self.is_valid_session_id(session_id):
            return
        cleaned = (synthesis or "").strip()
        if not cleaned:
            return
        path = self.get_session_file_path(session_id, "synthesis.json")
        if path:
            write_json_file(path, {"synthesis": cleaned})
