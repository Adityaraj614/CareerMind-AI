from pathlib import Path
import re
import uuid

from core.config import settings
from shared.exceptions import AppError
from shared.export import export_text_to_pdf


def generate_notes(source_text: str) -> str:
    """Generate study notes from source text (placeholder until notes generation is implemented)."""
    if not source_text.strip():
        return ""
    return "Notes generation is not implemented yet."


class NotesService:
    """Business logic for Saved Notes and standalone note PDF exports."""

    def __init__(self, exports_dir: str | Path | None = None):
        self.exports_dir = Path(exports_dir or settings.exports_dir).resolve()

    @staticmethod
    def generate_note_preview(source_text: str) -> dict:
        return {
            "implemented": False,
            "content": generate_notes(source_text),
        }

    def export_note_pdf(self, title: str, content: str) -> Path:
        self.exports_dir.mkdir(parents=True, exist_ok=True)
        safe_stem = (
            re.sub(r"[^a-z0-9-_]+", "-", title, flags=re.IGNORECASE).strip("-").lower()
            or "careermind-note"
        )
        output_path = self.exports_dir / f"{safe_stem}-{uuid.uuid4().hex[:8]}.pdf"
        try:
            return export_text_to_pdf(text=content, output_path=output_path, title=title)
        except RuntimeError as exc:
            raise AppError(str(exc), status_code=501) from exc
