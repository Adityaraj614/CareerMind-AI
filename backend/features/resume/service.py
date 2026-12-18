from pathlib import Path
import shutil
import uuid

from fastapi import UploadFile

from core.config import settings
from features.resume.matcher import match_resume_to_job
from shared.exceptions import ValidationError
from shared.files import sanitize_filename
from shared.pdf import validate_pdf_upload


class ResumeService:
    """Business logic for Resume Analyzer upload and analysis."""

    def __init__(self, uploads_dir: str | Path | None = None):
        self.uploads_dir = Path(uploads_dir or settings.uploads_dir).resolve()

    def upload_resume(self, file: UploadFile) -> dict:
        is_valid, validation_error = validate_pdf_upload(file)
        if not is_valid:
            raise ValidationError(validation_error or "Invalid PDF upload.")

        original_filename = sanitize_filename(file.filename, fallback="resume.pdf")
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        safe_filename = f"{uuid.uuid4()}_{original_filename}"
        upload_path = self.uploads_dir / safe_filename

        with open(upload_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        return {
            "message": "Resume uploaded successfully",
            "filename": original_filename,
        }

    @staticmethod
    def analyze_match(resume_text: str, job_description: str) -> dict:
        return match_resume_to_job(resume_text=resume_text, job_description=job_description)
