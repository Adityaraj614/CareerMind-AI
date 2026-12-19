import logging
import os
from pathlib import Path
import re
import shutil
import uuid

from fastapi import UploadFile

from core.ai.client import AIClient, get_ai_client
from core.ai.embeddings import EmbeddingService, get_embedding_service
from core.ai.exceptions import LLMProviderError, ResponseParseError
from core.ai.parsers import parse_json_response, truncate_context
from core.ai.prompts import format_chat_history
from core.config import settings
from features.study.chunking import basic_chunking, high_chunking, medium_chunking
from features.study.models import SourceCitation
from features.study.prompts import (
    BEGINNER_MODE_PROMPT,
    BEGINNER_MODE_TASK_CONFIG,
    EXAM_NOTES_PROMPT,
    EXAM_NOTES_TASK_CONFIG,
    RAG_PROMPT,
    RAG_TASK_CONFIG,
    SECTION_SYNTHESIS_PROMPT,
    SECTION_SYNTHESIS_TASK_CONFIG,
    SUMMARY_PROMPT,
    SUMMARY_TASK_CONFIG,
    format_beginner_guide_text,
    format_exam_notes_text,
    is_valid_beginner_guide,
    is_valid_exam_notes,
    normalize_beginner_guide,
    normalize_exam_notes,
)
from features.study.rag import (
    batch_chunks_for_hierarchical_summary,
    batch_texts_for_reduction,
    build_generation_context_from_chunks,
    build_retrieval_query,
    create_faiss_index,
    format_chunk_with_metadata,
    search_similar_chunks,
)
from features.study.repository import SESSION_CACHE_FILES, StudySessionRepository
from shared.exceptions import AppError, ExternalServiceError, NotFoundError, PDFProcessingError, ValidationError
from shared.export import export_text_to_pdf
from shared.files import sanitize_filename
from shared.pdf import clean_text, extract_text_from_pdf, validate_pdf_upload

logger = logging.getLogger("careermind.features.study")

VALID_MODES = {"basic", "medium", "high"}


def _has_readable_text(items) -> bool:
    if not items:
        return False
    for item in items:
        text = item.get("content", "") if isinstance(item, dict) else item
        if str(text).strip():
            return True
    return False


class StudyService:
    """Business logic and RAG orchestration for the Study Assistant feature."""

    def __init__(
        self,
        repository: StudySessionRepository | None = None,
        ai_client: AIClient | None = None,
        embedding_service: EmbeddingService | None = None,
        uploads_dir: str | Path | None = None,
        exports_dir: str | Path | None = None,
    ):
        self.repository = repository or StudySessionRepository()
        self.ai_client = ai_client or get_ai_client()
        self.embedding_service = embedding_service or get_embedding_service()
        self.uploads_dir = Path(uploads_dir or settings.uploads_dir).resolve()
        self.exports_dir = Path(exports_dir or settings.exports_dir).resolve()

    def process_pdf_upload(self, file: UploadFile, mode: str = "basic") -> dict:
        self.repository.cleanup_expired_sessions()

        normalized_mode = (mode or "basic").strip().lower()
        if normalized_mode not in VALID_MODES:
            raise ValidationError("Invalid retrieval mode selected")

        is_valid, validation_error = validate_pdf_upload(file)
        if not is_valid:
            raise ValidationError(validation_error or "Invalid PDF upload.")

        original_filename = sanitize_filename(file.filename, fallback="document.pdf")
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        upload_path = self.uploads_dir / f"{uuid.uuid4()}_{original_filename}"

        try:
            with open(upload_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)

            extracted_text = extract_text_from_pdf(upload_path)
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

            if not _has_readable_text(chunks):
                raise PDFProcessingError("No readable text found in PDF")

            embedding_texts = (
                [chunk["content"] for chunk in chunks]
                if normalized_mode == "high"
                else chunks
            )
            if not _has_readable_text(embedding_texts):
                raise PDFProcessingError("No readable text found in PDF")

            embeddings = self.embedding_service.encode(embedding_texts)
            if len(embeddings) == 0:
                raise PDFProcessingError("No readable text found in PDF")

            index = create_faiss_index(embeddings)
            session_id = str(uuid.uuid4())
            embedding_dim = int(embeddings.shape[1])

            self.repository.create_session(
                session_id=session_id,
                filename=original_filename,
                processing_mode=normalized_mode,
                chunk_count=len(chunks),
                strategy=strategy,
                embedding_dimension=embedding_dim,
                preview=preview,
                chunks=chunks,
                faiss_index=index,
                source_upload_path=upload_path,
            )

            logger.info(
                "Processed study PDF session=%s mode=%s chunks=%d device=%s",
                session_id,
                normalized_mode,
                len(chunks),
                self.embedding_service.get_device(),
            )

            return {
                "message": "PDF processed successfully",
                "filename": original_filename,
                "chunk_count": len(chunks),
                "preview": preview,
                "mode": normalized_mode,
                "strategy": strategy,
                "embedding_dimension": embedding_dim,
                "session_id": session_id,
            }
        finally:
            if upload_path.exists():
                try:
                    os.remove(upload_path)
                except OSError:
                    pass

    @staticmethod
    def _is_valid_cached_payload(cache_name: str, payload) -> bool:
        if not isinstance(payload, dict):
            return False
        if cache_name == "summary":
            return bool(str(payload.get("summary") or "").strip())
        if cache_name == "exam_notes":
            return is_valid_exam_notes(payload.get("notes"))
        if cache_name == "beginner_mode":
            return is_valid_beginner_guide(payload.get("guide"))
        return bool(payload)

    def get_session_cache(self, cache_name: str, session_id: str | None) -> dict:
        self.repository.cleanup_expired_sessions()
        if not self.repository.is_valid_session_id(session_id) or cache_name not in SESSION_CACHE_FILES:
            return {"exists": False}

        cached_data = self.repository.load_cache(cache_name, session_id)
        if not self._is_valid_cached_payload(cache_name, cached_data):
            return {"exists": False, "session_id": session_id}

        return {"exists": True, "session_id": session_id, **cached_data}

    def list_sessions(self) -> dict:
        self.repository.cleanup_expired_sessions()
        return {"sessions": self.repository.list_sessions()}

    def delete_session(self, session_id: str) -> dict:
        self.repository.cleanup_expired_sessions()
        outcome = self.repository.delete_session(session_id)
        if outcome == "invalid":
            raise ValidationError("Invalid session id")
        if outcome == "not_found":
            raise NotFoundError("Session not found")
        return {"deleted": True, "session_id": session_id}

    def get_session_metadata(self, session_id: str | None) -> dict:
        self.repository.cleanup_expired_sessions()
        if not self.repository.is_valid_session_id(session_id):
            return {"exists": False}
        metadata = self.repository.load_metadata(session_id)
        if not metadata:
            return {"exists": False}
        return {"exists": True, "metadata": metadata}

    def get_chat_history(self, session_id: str | None) -> dict:
        self.repository.cleanup_expired_sessions()
        if not self.repository.is_valid_session_id(session_id):
            return {"exists": False, "history": []}
        metadata = self.repository.load_metadata(session_id)
        if not metadata:
            return {"exists": False, "history": []}
        return {"exists": True, "history": self.repository.load_chat_history(session_id)}

    def ask_question(self, question: str, session_id: str) -> dict:
        self.repository.cleanup_expired_sessions()

        cleaned_question = question.strip()
        cleaned_session_id = session_id.strip()

        if not cleaned_question:
            raise ValidationError("Question is required")
        if not self.repository.is_valid_session_id(cleaned_session_id):
            raise ValidationError("No document session found")

        chunks = self.repository.load_chunks(cleaned_session_id)
        index = self.repository.load_faiss_index(cleaned_session_id)
        if not chunks or index is None:
            raise NotFoundError("Document session is unavailable")

        chat_history = self.repository.load_chat_history(cleaned_session_id)
        retrieval_query = build_retrieval_query(cleaned_question, chat_history)

        retrieved_chunks = search_similar_chunks(
            query=retrieval_query,
            chunks=chunks,
            index=index,
            top_k=settings.rag_top_k,
            embedding_service=self.embedding_service,
        )

        context_parts = []
        for chunk in retrieved_chunks:
            if isinstance(chunk, dict) and chunk.get("section"):
                header = chunk["section"]
                if chunk.get("subsection"):
                    header = f"{header} > {chunk['subsection']}"
                context_parts.append(f"SECTION:\n{header}\n\nCONTENT:\n{chunk['content']}")
            else:
                context_parts.append(chunk["content"])

        bounded_context = truncate_context("\n\n".join(context_parts), settings.max_context_chars)
        history_messages = format_chat_history(chat_history, max_turns=settings.max_history_turns)
        messages = RAG_PROMPT.build_messages(
            history=history_messages,
            context=bounded_context,
            question=cleaned_question,
        )

        try:
            final_answer = self.ai_client.generate_text(messages, RAG_TASK_CONFIG)
        except LLMProviderError as exc:
            logger.warning("RAG generation failed for session=%s: %s", cleaned_session_id, exc)
            raise ExternalServiceError("Unable to generate response right now. Please try again.") from exc

        metadata = self.repository.load_metadata(cleaned_session_id)
        default_doc_name = (metadata or {}).get("filename") or "Uploaded Document"

        unique_sources: list[dict] = []
        seen = set()
        for idx, chunk in enumerate(retrieved_chunks, start=1):
            if not isinstance(chunk, dict) or not str(chunk.get("content") or "").strip():
                continue
            section_name = chunk.get("section")
            chunk_label = chunk.get("subsection")
            if not section_name:
                chunk_id = chunk.get("chunk_id")
                section_name = f"Excerpt {int(chunk_id) + 1}" if chunk_id is not None else f"Excerpt {idx}"
            citation = SourceCitation(
                document=chunk.get("document") or default_doc_name,
                section=section_name,
                chunk=chunk_label,
                preview=chunk.get("content", "")[:500],
            )
            key = (citation.document, citation.section, citation.chunk)
            if key not in seen:
                seen.add(key)
                unique_sources.append(citation.to_dict())

        chat_history.extend([
            {"role": "user", "content": cleaned_question},
            {"role": "assistant", "content": final_answer},
        ])
        self.repository.save_chat_history(cleaned_session_id, chat_history[-100:])

        return {"answer": final_answer, "sources": unique_sources}

    def _reduce_segments_hierarchically(self, segments: list[str], batch_limit: int) -> str:
        """Iteratively synthesize document segments until the combined representation fits the context budget."""
        current_text = "\n\n".join(segments)
        current_batches = segments

        for _level in range(3):
            if len(current_text) <= settings.max_context_chars:
                return current_text

            batches = batch_texts_for_reduction(current_batches, batch_char_limit=batch_limit)
            if not batches:
                break

            synthesized_parts: list[str] = []
            total_batches = len(batches)
            for idx, batch_text in enumerate(batches, start=1):
                part_label = f"Part {idx} of {total_batches}"
                messages = SECTION_SYNTHESIS_PROMPT.build_messages(
                    part_label=part_label,
                    context=batch_text,
                )
                section_note = self.ai_client.generate_text(messages, SECTION_SYNTHESIS_TASK_CONFIG).strip()
                if section_note:
                    synthesized_parts.append(f"### {part_label}\n{section_note}")

            if not synthesized_parts:
                break

            current_batches = synthesized_parts
            current_text = "\n\n".join(synthesized_parts)
            if len(batches) == 1:
                break

        return truncate_context(current_text, settings.max_context_chars)

    def _get_generation_context(self, session_id: str) -> str:
        chunks = self.repository.load_chunks(session_id)
        if not chunks:
            raise NotFoundError("No document uploaded")

        formatted_chunks = [format_chunk_with_metadata(chunk) for chunk in chunks]
        non_empty_chunks = [item for item in formatted_chunks if item]
        if not non_empty_chunks:
            fallback = build_generation_context_from_chunks(chunks, None)
            if not fallback:
                raise NotFoundError("No document uploaded")
            return truncate_context(fallback, settings.max_context_chars)

        full_text = "\n\n".join(non_empty_chunks)
        if len(full_text) <= settings.max_context_chars:
            return full_text

        cached_synthesis = self.repository.load_document_synthesis(session_id)
        if cached_synthesis and len(cached_synthesis) <= settings.max_context_chars:
            return cached_synthesis

        batch_limit = max(2000, min(settings.max_context_chars - 2500, 9000))
        batches = batch_chunks_for_hierarchical_summary(chunks, batch_char_limit=batch_limit)
        synthesis = self._reduce_segments_hierarchically(batches, batch_limit=batch_limit)
        if synthesis:
            self.repository.save_document_synthesis(session_id, synthesis)
            return synthesis
        return truncate_context(full_text, settings.max_context_chars)

    def generate_summary(self, session_id: str) -> dict:
        self.repository.cleanup_expired_sessions()
        cleaned_session_id = session_id.strip()
        if not self.repository.is_valid_session_id(cleaned_session_id):
            raise ValidationError("No document session found")

        cached = self.repository.load_cache("summary", cleaned_session_id)
        if self._is_valid_cached_payload("summary", cached):
            return cached

        try:
            context = self._get_generation_context(cleaned_session_id)
            messages = SUMMARY_PROMPT.build_messages(context=context)
            summary = self.ai_client.generate_text(messages, SUMMARY_TASK_CONFIG).strip()
        except LLMProviderError as exc:
            logger.warning("Summary generation failed for session=%s: %s", cleaned_session_id, exc)
            raise ExternalServiceError("Unable to generate summary right now. Please try again.") from exc

        if not summary:
            raise AppError("Generated summary was empty. Please try again.", status_code=502)

        response = {"summary": summary}
        self.repository.save_cache("summary", response, cleaned_session_id)
        return response

    def generate_exam_notes(self, session_id: str) -> dict:
        self.repository.cleanup_expired_sessions()
        cleaned_session_id = session_id.strip()
        if not self.repository.is_valid_session_id(cleaned_session_id):
            raise ValidationError("No document session found")

        cached = self.repository.load_cache("exam_notes", cleaned_session_id)
        if self._is_valid_cached_payload("exam_notes", cached):
            return cached

        try:
            context = self._get_generation_context(cleaned_session_id)
            messages = EXAM_NOTES_PROMPT.build_messages(context=context)
            raw_notes = self.ai_client.generate_text(messages, EXAM_NOTES_TASK_CONFIG)
        except LLMProviderError as exc:
            logger.warning("Exam notes generation failed for session=%s: %s", cleaned_session_id, exc)
            raise ExternalServiceError("Unable to generate exam notes right now. Please try again.") from exc

        try:
            parsed = parse_json_response(raw_notes)
        except ResponseParseError as exc:
            logger.warning("Exam notes JSON parse failed for session=%s: %s", cleaned_session_id, exc)
            raise AppError("Unable to format exam notes", status_code=502) from exc

        normalized = normalize_exam_notes(parsed)
        if not is_valid_exam_notes(normalized):
            logger.warning("Exam notes generation returned empty structure for session=%s", cleaned_session_id)
            raise AppError("Generated exam notes were incomplete. Please try again.", status_code=502)

        response = {"notes": normalized}
        self.repository.save_cache("exam_notes", response, cleaned_session_id)
        return response

    def generate_beginner_mode(self, session_id: str) -> dict:
        self.repository.cleanup_expired_sessions()
        cleaned_session_id = session_id.strip()
        if not self.repository.is_valid_session_id(cleaned_session_id):
            raise ValidationError("No document session found")

        cached = self.repository.load_cache("beginner_mode", cleaned_session_id)
        if self._is_valid_cached_payload("beginner_mode", cached):
            return cached

        try:
            context = self._get_generation_context(cleaned_session_id)
            messages = BEGINNER_MODE_PROMPT.build_messages(context=context)
            raw_guide = self.ai_client.generate_text(messages, BEGINNER_MODE_TASK_CONFIG)
        except LLMProviderError as exc:
            logger.warning("Beginner mode generation failed for session=%s: %s", cleaned_session_id, exc)
            raise ExternalServiceError("Unable to generate beginner guide right now. Please try again.") from exc

        try:
            parsed = parse_json_response(raw_guide)
        except ResponseParseError as exc:
            logger.warning("Beginner mode JSON parse failed for session=%s: %s", cleaned_session_id, exc)
            raise AppError("Unable to format beginner guide", status_code=502) from exc

        normalized = normalize_beginner_guide(parsed)
        if not is_valid_beginner_guide(normalized):
            logger.warning("Beginner mode generation returned empty structure for session=%s", cleaned_session_id)
            raise AppError("Generated beginner guide was incomplete. Please try again.", status_code=502)

        response = {"guide": normalized}
        self.repository.save_cache("beginner_mode", response, cleaned_session_id)
        return response

    def prepare_export(self, kind: str, session_id: str | None, export_format: str = "txt") -> dict:
        self.repository.cleanup_expired_sessions()
        if kind not in SESSION_CACHE_FILES:
            raise ValidationError("Unsupported export type")
        if not self.repository.is_valid_session_id(session_id):
            raise ValidationError("No document session found")

        metadata = self.repository.load_metadata(session_id)
        cached = self.repository.load_cache(kind, session_id)
        if not metadata or not self._is_valid_cached_payload(kind, cached):
            raise NotFoundError("Generated content not found for export")

        filename = metadata.get("filename") or "document"
        safe_stem = (
            re.sub(r"[^a-z0-9-_]+", "-", Path(filename).stem, flags=re.IGNORECASE)
            .strip("-")
            .lower()
            or "study-notes"
        )

        if kind == "summary":
            text_content = str(cached.get("summary") or "")
            title = f"Summary - {filename}"
        elif kind == "exam_notes":
            text_content = format_exam_notes_text(cached.get("notes") or {}, filename)
            title = f"Exam Notes - {filename}"
        else:
            text_content = format_beginner_guide_text(cached.get("guide") or {}, filename)
            title = f"Beginner Guide - {filename}"

        fmt = (export_format or "txt").strip().lower()
        if fmt == "pdf":
            self.exports_dir.mkdir(parents=True, exist_ok=True)
            out_path = self.exports_dir / f"{safe_stem}-{kind}-{str(session_id)[:8]}.pdf"
            try:
                export_text_to_pdf(text_content, out_path, title=title)
            except RuntimeError as exc:
                raise AppError(str(exc), status_code=501) from exc
            return {
                "format": "pdf",
                "path": out_path,
                "filename": f"{safe_stem}-{kind}.pdf",
            }

        return {
            "format": "txt",
            "content": text_content,
            "filename": f"{safe_stem}-{kind}.txt",
        }
