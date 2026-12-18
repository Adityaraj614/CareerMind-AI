import logging
from pathlib import Path
import re

from fastapi import UploadFile

from core.config import settings
from shared.exceptions import PDFProcessingError
from shared.files import sanitize_filename

logger = logging.getLogger("careermind.shared.pdf")


def validate_pdf_upload(
    file: UploadFile,
    max_size_bytes: int | None = None,
    max_size_mb: int | None = None,
) -> tuple[bool, str | None]:
    """Validate uploaded PDF extension, MIME type, size bounds, and %PDF- magic signature."""
    effective_max_bytes = max_size_bytes if max_size_bytes is not None else settings.max_pdf_size_bytes
    effective_max_mb = max_size_mb if max_size_mb is not None else settings.max_pdf_size_mb

    filename = sanitize_filename(file.filename, fallback="")
    if not filename.lower().endswith(".pdf"):
        return False, "Only PDF files (.pdf) are supported."

    if file.content_type and file.content_type.lower() not in settings.allowed_pdf_content_types:
        return False, "Only PDF files are supported."

    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size <= 0:
        return False, "Uploaded PDF file is empty."

    if file_size > effective_max_bytes:
        return False, f"PDF exceeds maximum size of {effective_max_mb} MB."

    header = file.file.read(1024)
    file.file.seek(0)
    if b"%PDF-" not in header:
        return False, "Invalid PDF file signature."

    return True, None


def extract_text_from_pdf(pdf_path: str | Path) -> str:
    """Extract text from all pages of a PDF file with corruption/encryption handling."""
    path = Path(pdf_path)
    if not path.is_file():
        raise PDFProcessingError("Uploaded PDF file could not be found.")
    if path.stat().st_size == 0:
        raise PDFProcessingError("Uploaded PDF file is empty.")

    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise RuntimeError("pypdf dependency is not installed.") from exc

    try:
        reader = PdfReader(str(path))
        if getattr(reader, "is_encrypted", False):
            try:
                decrypt_result = reader.decrypt("")
                if not decrypt_result:
                    raise PDFProcessingError("Encrypted PDFs requiring a password are not supported.")
            except PDFProcessingError:
                raise
            except Exception as exc:
                raise PDFProcessingError("Encrypted PDFs requiring a password are not supported.") from exc

        if not getattr(reader, "pages", None):
            return ""

        pages_text: list[str] = []
        for page in reader.pages:
            text = page.extract_text() or ""
            if text.strip():
                pages_text.append(text)

        return "\n".join(pages_text)
    except PDFProcessingError:
        raise
    except Exception as exc:
        logger.warning("PDF extraction failed for %s: %s", path.name, exc)
        raise PDFProcessingError("Unable to read PDF file. It may be corrupted or unsupported.") from exc


def clean_text(text: str) -> str:
    """Clean extracted PDF text while preserving paragraph structure."""
    if not text:
        return ""

    text = text.replace("\x00", "")
    text = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"([A-Za-z])-\n([a-z])", r"\1\2", text)
    text = re.sub(r"\n\s*\n", "\n\n", text)

    lines = text.split("\n")
    cleaned_lines = [" ".join(line.split()) for line in lines]

    cleaned_text = "\n".join(cleaned_lines)
    cleaned_text = re.sub(r"\n{3,}", "\n\n", cleaned_text)
    return cleaned_text.strip()
