from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
import shutil
import sys
import uuid

import faiss
from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import config  # noqa: E402
from ai.chunking.basic_chunker import basic_chunking  # noqa: E402
from ai.chunking.high_chunker import high_chunking  # noqa: E402
from ai.chunking.medium_chunker import medium_chunking  # noqa: E402
from ai.llm import (  # noqa: E402
    LLMProviderError,
    generate_beginner_mode,
    generate_exam_notes,
    generate_rag_response,
    generate_summary,
    normalize_beginner_guide,
    normalize_exam_notes,
    parse_json_response,
)
from ai.pdf_export import export_text_to_pdf  # noqa: E402
from ai.rag import (  # noqa: E402
    clean_text,
    create_faiss_index,
    extract_text_from_pdf,
    generate_embeddings,
    get_embedding_device,
    search_similar_chunks,
)

logger = config.configure_logging()

SESSIONS_DIR = str(config.SESSIONS_DIR)
UPLOADS_DIR = str(config.UPLOADS_DIR)
EXPORTS_DIR = str(config.EXPORTS_DIR)
SESSION_EXPIRY_HOURS = config.SESSION_EXPIRY_HOURS
MAX_PDF_SIZE_BYTES = config.MAX_PDF_SIZE_BYTES
ALLOWED_PDF_CONTENT_TYPES = config.ALLOWED_PDF_CONTENT_TYPES

SESSION_CACHE_FILES = {
    "summary": "summary.json",
    "exam_notes": "exam_notes.json",
    "beginner_mode": "beginner_mode.json",
}

VALID_MODES = {"basic", "medium", "high"}

_REFERENTIAL_CUES = frozenset({
    "it", "this", "that", "these", "those", "they", "them", "their",
    "above", "previous", "earlier", "second", "first", "third", "next",
})

_FOLLOW_UP_CUES = _REFERENTIAL_CUES | frozenset({
    "more", "elaborate", "clarify", "explain", "example", "examples",
    "why", "how", "compare", "difference",
})


class SessionRequest(BaseModel):
    session_id: str = Field(..., min_length=1)


class AskQuestionRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=4000)
    session_id: str = Field(..., min_length=1)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    config.ensure_storage_dirs()
    os.makedirs(SESSIONS_DIR, exist_ok=True)
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    os.makedirs(EXPORTS_DIR, exist_ok=True)
    cleanup_expired_sessions()
    logger.info(
        "CareerMind AI started (env=%s, storage=%s, sessions_dir=%s)",
        config.APP_ENV,
        config.STORAGE_BACKEND,
        SESSIONS_DIR,
    )
    yield


app = FastAPI(
    title="CareerMind AI",
    description="AI-powered document learning and study workspace",
    lifespan=lifespan,
)

if config.CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.CORS_ORIGINS,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    logger.debug("Request validation error: %s", exc.errors())
    return JSONResponse(
        status_code=400,
        content={"error": "Invalid request payload."},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled server error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"error": "An internal error occurred. Please try again."},
    )


app.mount(
    "/static",
    StaticFiles(directory=str(BACKEND_DIR / "static")),
    name="static",
)

templates = Jinja2Templates(directory=str(BACKEND_DIR / "templates"))


def get_utc_now() -> datetime:
    return datetime.now(timezone.utc)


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


def is_valid_session_id(session_id: str | None) -> bool:
    if not session_id or not isinstance(session_id, str):
        return False
    try:
        parsed = uuid.UUID(session_id)
        return str(parsed) == session_id.lower()
    except ValueError:
        return False


def has_readable_text(items) -> bool:
    if not items:
        return False
    for item in items:
        text = item.get("content", "") if isinstance(item, dict) else item
        if str(text).strip():
            return True
    return False


def select_basic_generation_chunks(chunks):
    if not chunks:
        return []

    target_count = 10
    total_chunks = len(chunks)
    if total_chunks <= target_count:
        return chunks

    selected_indices = []
    seen_indices = set()
    for position in range(target_count):
        index = round(position * (total_chunks - 1) / (target_count - 1))
        if index in seen_indices:
            continue
        seen_indices.add(index)
        selected_indices.append(index)

    return [chunks[index] for index in selected_indices]


def select_medium_generation_chunks(chunks):
    if not chunks:
        return []

    target_count = 15
    window_size = 5
    total_chunks = len(chunks)
    if total_chunks <= target_count:
        return chunks

    middle_start = max(0, (total_chunks // 2) - (window_size // 2))
    candidate_indices = [
        *range(0, window_size),
        *range(middle_start, middle_start + window_size),
        *range(total_chunks - window_size, total_chunks),
    ]

    selected_indices = []
    seen_indices = set()
    for index in candidate_indices:
        if index < 0 or index >= total_chunks or index in seen_indices:
            continue
        seen_indices.add(index)
        selected_indices.append(index)

    selected_indices.sort()
    return [chunks[index] for index in selected_indices]


def select_high_generation_chunks(chunks):
    if not chunks:
        return []

    target_count = 20
    total_chunks = len(chunks)
    if total_chunks <= target_count:
        return chunks

    sections: dict[str, list[int]] = {}
    section_order: list[str] = []

    for index, chunk in enumerate(chunks):
        section = (
            chunk.get("section") or f"unknown_section_{index}"
            if isinstance(chunk, dict)
            else f"unknown_section_{index}"
        )
        if section not in sections:
            sections[section] = []
            section_order.append(section)
        sections[section].append(index)

    seen_indices: set[int] = set()

    def add_index(idx: int):
        if len(seen_indices) >= target_count or idx in seen_indices:
            return
        seen_indices.add(idx)

    for section in section_order:
        if len(seen_indices) >= target_count:
            break
        add_index(sections[section][0])

    for section in section_order:
        if len(seen_indices) >= target_count:
            break
        section_indices = sections[section]
        if len(section_indices) <= 2:
            continue
        add_index(section_indices[len(section_indices) // 2])

    return [chunks[index] for index in sorted(seen_indices)]


def cleanup_expired_sessions() -> None:
    if not os.path.exists(SESSIONS_DIR):
        return

    expiry_cutoff = get_utc_now() - timedelta(hours=SESSION_EXPIRY_HOURS)

    for session_id in os.listdir(SESSIONS_DIR):
        session_path = os.path.join(SESSIONS_DIR, session_id)
        if not os.path.isdir(session_path):
            continue

        metadata_path = os.path.join(session_path, "metadata.json")
        should_delete = False

        if os.path.exists(metadata_path):
            try:
                with open(metadata_path, "r", encoding="utf-8") as file:
                    metadata = json.load(file)
                created_at = parse_created_at(metadata.get("created_at"))
                should_delete = not created_at or created_at < expiry_cutoff
            except (OSError, json.JSONDecodeError):
                should_delete = True
        else:
            should_delete = True

        if should_delete:
            shutil.rmtree(session_path, ignore_errors=True)


def get_session_path(session_id: str | None) -> str | None:
    if not is_valid_session_id(session_id):
        return None
    candidate = os.path.join(SESSIONS_DIR, session_id)
    return candidate if is_safe_session_path(candidate) else None


def is_safe_session_path(session_path: str | None) -> bool:
    if not session_path:
        return False
    sessions_root = os.path.abspath(SESSIONS_DIR)
    target_path = os.path.abspath(session_path)
    try:
        return os.path.commonpath([sessions_root, target_path]) == sessions_root and target_path != sessions_root
    except ValueError:
        return False


def load_session_metadata(session_id: str | None) -> dict | None:
    session_path = get_session_path(session_id)
    if not session_path:
        return None

    metadata_path = os.path.join(session_path, "metadata.json")
    if not os.path.exists(metadata_path):
        return None

    try:
        with open(metadata_path, "r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return None


def get_all_session_metadata() -> list[dict]:
    if not os.path.exists(SESSIONS_DIR):
        return []

    sessions = []
    for session_id in os.listdir(SESSIONS_DIR):
        session_path = os.path.join(SESSIONS_DIR, session_id)
        if not os.path.isdir(session_path):
            continue
        metadata = load_session_metadata(session_id)
        if not metadata:
            continue
        sessions.append({
            "session_id": metadata.get("session_id"),
            "filename": metadata.get("filename"),
            "processing_mode": metadata.get("processing_mode"),
            "created_at": metadata.get("created_at"),
        })

    return sorted(
        sessions,
        key=lambda session: session.get("created_at") or "",
        reverse=True,
    )


def get_session_file_path(session_id: str | None, filename: str) -> str | None:
    session_path = get_session_path(session_id)
    if not session_path:
        return None
    return os.path.join(session_path, filename)


def save_session_json(session_id: str, filename: str, data) -> str | None:
    path = get_session_file_path(session_id, filename)
    if not path:
        return None
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)
    return path


def save_chunks(session_id: str, chunks) -> str | None:
    return save_session_json(session_id, "chunks.json", chunks)


def load_chunks(session_id: str):
    path = get_session_file_path(session_id, "chunks.json")
    if not path or not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return None


def save_faiss_index(session_id: str, index) -> str | None:
    path = get_session_file_path(session_id, "faiss.index")
    if not path:
        return None
    os.makedirs(os.path.dirname(path), exist_ok=True)
    faiss.write_index(index, path)
    return path


def load_faiss_index(session_id: str):
    path = get_session_file_path(session_id, "faiss.index")
    if not path or not os.path.exists(path):
        return None
    try:
        return faiss.read_index(path)
    except RuntimeError:
        return None


def load_chat_history(session_id: str) -> list[dict]:
    path = get_session_file_path(session_id, "chat_history.json")
    if not path or not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as file:
            history = json.load(file)
        return history if isinstance(history, list) else []
    except (OSError, json.JSONDecodeError):
        return []


def save_chat_history(session_id: str, history: list[dict]) -> None:
    safe_history = []
    for message in history:
        if not isinstance(message, dict):
            continue
        role = message.get("role")
        content = message.get("content")
        if role not in {"user", "assistant"} or not content:
            continue
        safe_history.append({"role": role, "content": str(content)})

    save_session_json(session_id, "chat_history.json", safe_history)


def create_study_session(
    session_id: str,
    filename: str,
    processing_mode: str,
    chunk_count: int,
    strategy: str,
    embedding_dimension: int,
    preview: str,
    chunks_path: str | None,
    faiss_index_path: str | None,
    document_path: str | None = None,
) -> str:
    session_path = get_session_path(session_id)
    if not session_path:
        raise ValueError("Invalid session_id")

    os.makedirs(session_path, exist_ok=True)

    metadata = {
        "session_id": session_id,
        "filename": filename,
        "processing_mode": processing_mode,
        "chunk_count": chunk_count,
        "strategy": strategy,
        "embedding_dimension": embedding_dimension,
        "preview": preview,
        "chunks_path": chunks_path,
        "faiss_index_path": faiss_index_path,
        "document_path": document_path,
        "created_at": get_utc_now().isoformat(),
    }

    save_session_json(session_id, "metadata.json", metadata)
    return session_id


def get_cache_path(cache_name: str, session_id: str | None) -> str | None:
    filename = SESSION_CACHE_FILES.get(cache_name)
    if not filename:
        return None
    return get_session_file_path(session_id, filename)


def load_cache(cache_name: str, session_id: str | None):
    cache_path = get_cache_path(cache_name, session_id)
    if not cache_path or not os.path.exists(cache_path):
        return None
    try:
        with open(cache_path, "r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return None


def save_cache(cache_name: str, data, session_id: str | None) -> None:
    filename = SESSION_CACHE_FILES.get(cache_name)
    if not filename or not is_valid_session_id(session_id):
        return
    save_session_json(session_id, filename, data)


def build_generation_context(session_id: str) -> str | None:
    chunks = load_chunks(session_id)
    if not chunks:
        return None

    metadata = load_session_metadata(session_id)
    processing_mode = metadata.get("processing_mode") if metadata else None

    if processing_mode == "basic":
        generation_chunks = select_basic_generation_chunks(chunks)
    elif processing_mode == "medium":
        generation_chunks = select_medium_generation_chunks(chunks)
    else:
        generation_chunks = select_high_generation_chunks(chunks)

    parts = []
    for chunk in generation_chunks:
        text = chunk.get("content", "") if isinstance(chunk, dict) else str(chunk)
        if text.strip():
            parts.append(text.strip())

    return "\n\n".join(parts) if parts else None


def build_retrieval_query(question: str, chat_history: list[dict]) -> str:
    """Enrich short or referential follow-up questions with recent user turn context for FAISS."""
    cleaned = question.strip()
    if not chat_history:
        return cleaned

    tokens = re.findall(r"[a-z0-9]+", cleaned.lower())
    is_follow_up = (
        (len(tokens) <= 8 and any(token in _FOLLOW_UP_CUES for token in tokens))
        or (len(tokens) <= 14 and any(token in _REFERENTIAL_CUES for token in tokens))
    )
    if not is_follow_up:
        return cleaned

    previous_user_questions = [
        str(msg.get("content") or "").strip()
        for msg in chat_history
        if isinstance(msg, dict) and msg.get("role") == "user" and str(msg.get("content") or "").strip()
    ]
    if not previous_user_questions:
        return cleaned

    return f"{previous_user_questions[-1]} {cleaned}"


def _validate_pdf_upload(file: UploadFile) -> tuple[bool, str | None]:
    filename = os.path.basename(file.filename or "")
    if not filename.lower().endswith(".pdf"):
        return False, "Only PDF files (.pdf) are supported."

    if file.content_type and file.content_type.lower() not in ALLOWED_PDF_CONTENT_TYPES:
        return False, "Only PDF files are supported."

    file.file.seek(0, os.SEEK_END)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size <= 0:
        return False, "Uploaded PDF file is empty."

    if file_size > MAX_PDF_SIZE_BYTES:
        return False, f"PDF exceeds maximum size of {config.MAX_PDF_SIZE_MB} MB."

    header = file.file.read(1024)
    file.file.seek(0)
    if b"%PDF-" not in header:
        return False, "Invalid PDF file signature."

    return True, None


def _format_exam_notes_text(notes: dict, filename: str) -> str:
    lines = [f"CareerMind AI - Exam Notes: {filename}", ""]
    lines.append(f"Estimated Revision Time: {notes.get('estimated_revision_minutes', 10)} mins")
    lines.append("")
    lines.append("=== IMPORTANT TOPICS ===")
    for idx, topic in enumerate(notes.get("important_topics") or [], start=1):
        lines.append(f"{idx}. {topic.get('title', 'Topic')}")
        if topic.get("explanation"):
            lines.append(f"   {topic['explanation']}")
        for point in topic.get("points") or []:
            lines.append(f"   - {point}")
        if topic.get("example"):
            lines.append(f"   Example: {topic['example']}")
        lines.append("")

    pq = notes.get("practice_questions") or {}
    lines.append("=== PRACTICE QUESTIONS ===")
    for label, key in [("3-Mark", "three_mark"), ("5-Mark", "five_mark"), ("Long", "long")]:
        items = pq.get(key) or []
        if items:
            lines.append(f"{label} Questions:")
            for q in items:
                lines.append(f" - {q}")
            lines.append("")

    concepts = notes.get("key_concepts") or []
    if concepts:
        lines.append("=== KEY CONCEPTS ===")
        for item in concepts:
            lines.append(f"- {item.get('term', '')}: {item.get('definition', '')}")
        lines.append("")

    checklist = notes.get("revision_checklist") or []
    if checklist:
        lines.append("=== REVISION CHECKLIST ===")
        for item in checklist:
            mark = "[x]" if item.get("completed") else "[ ]"
            lines.append(f"{mark} {item.get('text', '')}")

    return "\n".join(lines).strip()


def _format_beginner_guide_text(guide: dict, filename: str) -> str:
    lines = [f"CareerMind AI - Beginner Guide: {filename}", ""]
    lines.append(f"Topic: {guide.get('topic', filename)}")
    lines.append(f"Level: {guide.get('learning_level', 'Beginner')} | Difficulty: {guide.get('difficulty', 'Easy -> Medium')}")
    lines.append("")

    expl = guide.get("simplified_explanation") or {}
    lines.append(f"=== {expl.get('title', 'Simplified Explanation')} ===")
    for p in expl.get("paragraphs") or []:
        lines.append(p)
        lines.append("")
    if expl.get("analogy"):
        lines.append(f"Analogy: {expl['analogy']}")
        lines.append("")

    lines.append("=== HOW IT WORKS ===")
    for step in guide.get("how_it_works") or []:
        lines.append(f"{step.get('label', 'Step')}: {step.get('title', '')} - {step.get('description', '')}")
    lines.append("")

    lines.append("=== EXAMPLES ===")
    for ex in guide.get("examples") or []:
        lines.append(f"- {ex.get('title', '')}: {ex.get('description', '')}")
    lines.append("")

    lines.append("=== QUICK TAKEAWAYS ===")
    for t in guide.get("takeaways") or []:
        lines.append(f"- {t}")
    lines.append("")

    lines.append("=== WHAT YOU LEARNED ===")
    for item in guide.get("learned") or []:
        lines.append(f"[x] {item}")

    return "\n".join(lines).strip()


# =========================
# HEALTH & PAGES
# =========================


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "environment": config.APP_ENV,
        "storage_backend": config.STORAGE_BACKEND,
        "embedding_device": get_embedding_device(),
        "llm_configured": bool(config.GROQ_API_KEY),
    }


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse(request=request, name="index.html")


@app.get("/study", response_class=HTMLResponse)
async def study(request: Request):
    return templates.TemplateResponse(request=request, name="study.html")


@app.get("/resume", response_class=HTMLResponse)
async def resume(request: Request):
    return templates.TemplateResponse(request=request, name="resume.html")


@app.get("/notes", response_class=HTMLResponse)
async def notes(request: Request):
    return templates.TemplateResponse(request=request, name="notes.html")


# =========================
# STUDY PDF UPLOAD
# =========================


@app.post("/upload-study-pdf")
async def upload_study_pdf(
    file: UploadFile = File(...),
    mode: str = Form("basic"),
):
    cleanup_expired_sessions()

    normalized_mode = (mode or "basic").strip().lower()
    if normalized_mode not in VALID_MODES:
        return JSONResponse(
            status_code=400,
            content={"error": "Invalid retrieval mode selected"},
        )

    is_valid, validation_error = _validate_pdf_upload(file)
    if not is_valid:
        return JSONResponse(
            status_code=400,
            content={"error": validation_error},
        )

    original_filename = os.path.basename(file.filename or "document.pdf")
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    temp_filename = f"{uuid.uuid4()}_{original_filename}"
    upload_path = os.path.join(UPLOADS_DIR, temp_filename)

    try:
        with open(upload_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        try:
            extracted_text = extract_text_from_pdf(upload_path)
        except ValueError as exc:
            return JSONResponse(status_code=400, content={"error": str(exc)})

        cleaned_text = clean_text(extracted_text)

        if normalized_mode == "basic":
            chunks = basic_chunking(cleaned_text)
            preview = cleaned_text[:1000]
            strategy = "Fixed-size overlap chunking"
        elif normalized_mode == "medium":
            chunks = medium_chunking(cleaned_text)
            preview = cleaned_text[:1000]
            strategy = "Paragraph-aware overlap chunking"
        else:
            chunks = high_chunking(cleaned_text, document_name=original_filename)
            preview = chunks[0]["content"][:1000] if chunks else ""
            strategy = "Heading-aware semantic chunking"

        if not has_readable_text(chunks):
            return JSONResponse(
                status_code=400,
                content={"error": "No readable text found in PDF"},
            )

        embedding_texts = (
            [chunk["content"] for chunk in chunks]
            if normalized_mode == "high"
            else chunks
        )

        if not has_readable_text(embedding_texts):
            return JSONResponse(
                status_code=400,
                content={"error": "No readable text found in PDF"},
            )

        embeddings = generate_embeddings(embedding_texts)
        if len(embeddings) == 0:
            return JSONResponse(
                status_code=400,
                content={"error": "No readable text found in PDF"},
            )

        index = create_faiss_index(embeddings)

        session_id = str(uuid.uuid4())
        session_path = get_session_path(session_id)
        os.makedirs(session_path, exist_ok=True)

        persisted_pdf_path = os.path.join(session_path, "source.pdf")
        shutil.move(upload_path, persisted_pdf_path)

        chunks_path = save_chunks(session_id, chunks)
        faiss_index_path = save_faiss_index(session_id, index)

        create_study_session(
            session_id=session_id,
            filename=original_filename,
            processing_mode=normalized_mode,
            chunk_count=len(chunks),
            strategy=strategy,
            embedding_dimension=int(embeddings.shape[1]),
            preview=preview,
            chunks_path=chunks_path,
            faiss_index_path=faiss_index_path,
            document_path=persisted_pdf_path,
        )

        logger.info(
            "Processed study PDF session=%s mode=%s chunks=%d device=%s",
            session_id,
            normalized_mode,
            len(chunks),
            get_embedding_device(),
        )

        return {
            "message": "PDF processed successfully",
            "filename": original_filename,
            "chunk_count": len(chunks),
            "preview": preview,
            "mode": normalized_mode,
            "strategy": strategy,
            "embedding_dimension": int(embeddings.shape[1]),
            "session_id": session_id,
        }
    finally:
        if os.path.exists(upload_path):
            try:
                os.remove(upload_path)
            except OSError:
                pass


# =========================
# SESSION MANAGEMENT
# =========================


@app.get("/session-cache/{cache_name}")
async def get_session_cache(cache_name: str, session_id: str | None = None):
    cleanup_expired_sessions()

    if not is_valid_session_id(session_id) or cache_name not in SESSION_CACHE_FILES:
        return {"exists": False}

    cached_data = load_cache(cache_name, session_id)
    if not cached_data:
        return {"exists": False, "session_id": session_id}

    return {"exists": True, "session_id": session_id, **cached_data}


@app.get("/sessions")
async def get_sessions():
    cleanup_expired_sessions()
    return {"sessions": get_all_session_metadata()}


@app.delete("/sessions/{session_id}")
async def delete_session(session_id: str):
    cleanup_expired_sessions()

    if not is_valid_session_id(session_id):
        return JSONResponse(status_code=400, content={"error": "Invalid session id"})

    session_path = get_session_path(session_id)
    if not session_path or not is_safe_session_path(session_path):
        return JSONResponse(status_code=400, content={"error": "Invalid session path"})

    if not os.path.isdir(session_path):
        return JSONResponse(status_code=404, content={"error": "Session not found"})

    shutil.rmtree(session_path)
    return {"deleted": True, "session_id": session_id}


@app.get("/session-metadata")
async def get_session_metadata(session_id: str | None = None):
    cleanup_expired_sessions()

    if not is_valid_session_id(session_id):
        return {"exists": False}

    metadata = load_session_metadata(session_id)
    if not metadata:
        return {"exists": False}

    return {"exists": True, "metadata": metadata}


@app.get("/chat-history")
async def get_chat_history(session_id: str | None = None):
    cleanup_expired_sessions()

    if not is_valid_session_id(session_id):
        return {"exists": False, "history": []}

    metadata = load_session_metadata(session_id)
    if not metadata:
        return {"exists": False, "history": []}

    return {"exists": True, "history": load_chat_history(session_id)}


# =========================
# ASK QUESTIONS (CONVERSATION-AWARE RAG)
# =========================


@app.post("/ask-question")
async def ask_question(payload: AskQuestionRequest):
    cleanup_expired_sessions()

    question = payload.question.strip()
    session_id = payload.session_id.strip()

    if not question:
        return JSONResponse(status_code=400, content={"error": "Question is required"})

    if not is_valid_session_id(session_id):
        return JSONResponse(status_code=400, content={"error": "No document session found"})

    chunks = load_chunks(session_id)
    index = load_faiss_index(session_id)
    if not chunks or index is None:
        return JSONResponse(status_code=404, content={"error": "Document session is unavailable"})

    chat_history = load_chat_history(session_id)
    retrieval_query = build_retrieval_query(question, chat_history)

    retrieved_chunks = search_similar_chunks(
        query=retrieval_query,
        chunks=chunks,
        index=index,
        top_k=config.RAG_TOP_K,
    )

    context_parts = []
    for chunk in retrieved_chunks:
        if isinstance(chunk, dict) and chunk.get("section"):
            header = chunk["section"]
            if chunk.get("subsection"):
                header = f"{header} > {chunk['subsection']}"
            formatted_chunk = f"SECTION:\n{header}\n\nCONTENT:\n{chunk['content']}"
        else:
            formatted_chunk = chunk["content"]
        context_parts.append(formatted_chunk)

    context = "\n\n".join(context_parts)

    try:
        final_answer = generate_rag_response(
            question,
            context,
            chat_history=chat_history,
        )
    except LLMProviderError as exc:
        logger.warning("RAG generation failed for session=%s: %s", session_id, exc)
        return JSONResponse(
            status_code=503,
            content={"error": "Unable to generate response right now. Please try again."},
        )

    sources = []
    for chunk in retrieved_chunks:
        if isinstance(chunk, dict) and chunk.get("section"):
            sources.append({
                "document": chunk["document"],
                "section": chunk["section"],
                "chunk": chunk.get("subsection"),
                "preview": chunk.get("content", "")[:500],
            })

    unique_sources = []
    seen = set()
    for source in sources:
        key = (source["document"], source["section"], source.get("chunk"))
        if key not in seen:
            seen.add(key)
            unique_sources.append(source)

    chat_history.extend([
        {"role": "user", "content": question},
        {"role": "assistant", "content": final_answer},
    ])
    save_chat_history(session_id, chat_history[-100:])

    return {"answer": final_answer, "sources": unique_sources}


# =========================
# GENERATE SUMMARY / EXAM NOTES / BEGINNER MODE
# =========================


@app.post("/generate-summary")
async def generate_ai_summary(payload: SessionRequest):
    cleanup_expired_sessions()

    session_id = payload.session_id.strip()
    if not is_valid_session_id(session_id):
        return JSONResponse(status_code=400, content={"error": "No document session found"})

    cached_summary = load_cache("summary", session_id)
    if cached_summary:
        return cached_summary

    context = build_generation_context(session_id)
    if not context:
        return JSONResponse(status_code=404, content={"error": "No document uploaded"})

    try:
        summary = generate_summary(context)
    except LLMProviderError as exc:
        logger.warning("Summary generation failed for session=%s: %s", session_id, exc)
        return JSONResponse(
            status_code=503,
            content={"error": "Unable to generate summary right now. Please try again."},
        )

    response = {"summary": summary}
    save_cache("summary", response, session_id)
    return response


@app.post("/generate-exam-notes")
async def generate_ai_exam_notes(payload: SessionRequest):
    cleanup_expired_sessions()

    session_id = payload.session_id.strip()
    if not is_valid_session_id(session_id):
        return JSONResponse(status_code=400, content={"error": "No document session found"})

    cached_notes = load_cache("exam_notes", session_id)
    if cached_notes:
        return cached_notes

    context = build_generation_context(session_id)
    if not context:
        return JSONResponse(status_code=404, content={"error": "No document uploaded"})

    try:
        raw_notes = generate_exam_notes(context)
    except LLMProviderError as exc:
        logger.warning("Exam notes generation failed for session=%s: %s", session_id, exc)
        return JSONResponse(
            status_code=503,
            content={"error": "Unable to generate exam notes right now. Please try again."},
        )

    try:
        parsed_notes = parse_json_response(raw_notes)
    except ValueError as exc:
        logger.warning("Exam notes JSON parse failed for session=%s: %s", session_id, exc)
        return JSONResponse(status_code=502, content={"error": "Unable to format exam notes"})

    response = {"notes": normalize_exam_notes(parsed_notes)}
    save_cache("exam_notes", response, session_id)
    return response


@app.post("/generate-beginner-mode")
async def generate_ai_beginner_mode(payload: SessionRequest):
    cleanup_expired_sessions()

    session_id = payload.session_id.strip()
    if not is_valid_session_id(session_id):
        return JSONResponse(status_code=400, content={"error": "No document session found"})

    cached_guide = load_cache("beginner_mode", session_id)
    if cached_guide:
        return cached_guide

    context = build_generation_context(session_id)
    if not context:
        return JSONResponse(status_code=404, content={"error": "No document uploaded"})

    try:
        raw_guide = generate_beginner_mode(context)
    except LLMProviderError as exc:
        logger.warning("Beginner mode generation failed for session=%s: %s", session_id, exc)
        return JSONResponse(
            status_code=503,
            content={"error": "Unable to generate beginner guide right now. Please try again."},
        )

    try:
        parsed_guide = parse_json_response(raw_guide)
    except ValueError as exc:
        logger.warning("Beginner mode JSON parse failed for session=%s: %s", session_id, exc)
        return JSONResponse(status_code=502, content={"error": "Unable to format beginner guide"})

    response = {"guide": normalize_beginner_guide(parsed_guide)}
    save_cache("beginner_mode", response, session_id)
    return response


# =========================
# EXPORT SESSION OUTPUT
# =========================


@app.get("/export-session/{kind}")
async def export_session_content(
    kind: str,
    session_id: str | None = None,
    format: str = "txt",
):
    cleanup_expired_sessions()

    if kind not in SESSION_CACHE_FILES:
        return JSONResponse(status_code=400, content={"error": "Unsupported export type"})

    if not is_valid_session_id(session_id):
        return JSONResponse(status_code=400, content={"error": "No document session found"})

    metadata = load_session_metadata(session_id)
    cached = load_cache(kind, session_id)
    if not metadata or not cached:
        return JSONResponse(status_code=404, content={"error": "Generated content not found for export"})

    filename = metadata.get("filename") or "document"
    safe_stem = re.sub(r"[^a-z0-9-_]+", "-", Path(filename).stem, flags=re.IGNORECASE).strip("-").lower() or "study-notes"

    if kind == "summary":
        text_content = str(cached.get("summary") or "")
        title = f"Summary - {filename}"
    elif kind == "exam_notes":
        text_content = _format_exam_notes_text(cached.get("notes") or {}, filename)
        title = f"Exam Notes - {filename}"
    else:
        text_content = _format_beginner_guide_text(cached.get("guide") or {}, filename)
        title = f"Beginner Guide - {filename}"

    export_format = (format or "txt").strip().lower()
    if export_format == "pdf":
        os.makedirs(EXPORTS_DIR, exist_ok=True)
        out_path = os.path.join(EXPORTS_DIR, f"{safe_stem}-{kind}-{session_id[:8]}.pdf")
        try:
            export_text_to_pdf(text_content, out_path, title=title)
        except RuntimeError as exc:
            return JSONResponse(status_code=501, content={"error": str(exc)})
        return FileResponse(
            path=out_path,
            media_type="application/pdf",
            filename=f"{safe_stem}-{kind}.pdf",
        )

    return PlainTextResponse(
        content=text_content,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_stem}-{kind}.txt"'
        },
    )


# =========================
# RESUME PDF UPLOAD (SECURED)
# =========================


@app.post("/upload-resume-pdf")
async def upload_resume_pdf(file: UploadFile = File(...)):
    is_valid, validation_error = _validate_pdf_upload(file)
    if not is_valid:
        return JSONResponse(status_code=400, content={"error": validation_error})

    original_filename = os.path.basename(file.filename or "resume.pdf")
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    safe_filename = f"{uuid.uuid4()}_{original_filename}"
    upload_path = os.path.join(UPLOADS_DIR, safe_filename)

    with open(upload_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {
        "message": "Resume uploaded successfully",
        "filename": original_filename,
    }
