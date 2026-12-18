from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import FileResponse, PlainTextResponse

from features.study.schemas import AskQuestionRequest, SessionRequest
from features.study.service import StudyService

router = APIRouter(tags=["Study Assistant"])

_default_study_service: StudyService | None = None


def get_study_service() -> StudyService:
    global _default_study_service
    if _default_study_service is None:
        _default_study_service = StudyService()
    return _default_study_service


@router.post("/upload-study-pdf")
async def upload_study_pdf(
    file: UploadFile = File(...),
    mode: str = Form("basic"),
    service: StudyService = Depends(get_study_service),
):
    return service.process_pdf_upload(file=file, mode=mode)


@router.get("/session-cache/{cache_name}")
async def get_session_cache(
    cache_name: str,
    session_id: str | None = None,
    service: StudyService = Depends(get_study_service),
):
    return service.get_session_cache(cache_name=cache_name, session_id=session_id)


@router.get("/sessions")
async def get_sessions(service: StudyService = Depends(get_study_service)):
    return service.list_sessions()


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    service: StudyService = Depends(get_study_service),
):
    return service.delete_session(session_id=session_id)


@router.get("/session-metadata")
async def get_session_metadata(
    session_id: str | None = None,
    service: StudyService = Depends(get_study_service),
):
    return service.get_session_metadata(session_id=session_id)


@router.get("/chat-history")
async def get_chat_history(
    session_id: str | None = None,
    service: StudyService = Depends(get_study_service),
):
    return service.get_chat_history(session_id=session_id)


@router.post("/ask-question")
async def ask_question(
    payload: AskQuestionRequest,
    service: StudyService = Depends(get_study_service),
):
    return service.ask_question(question=payload.question, session_id=payload.session_id)


@router.post("/generate-summary")
async def generate_ai_summary(
    payload: SessionRequest,
    service: StudyService = Depends(get_study_service),
):
    return service.generate_summary(session_id=payload.session_id)


@router.post("/generate-exam-notes")
async def generate_ai_exam_notes(
    payload: SessionRequest,
    service: StudyService = Depends(get_study_service),
):
    return service.generate_exam_notes(session_id=payload.session_id)


@router.post("/generate-beginner-mode")
async def generate_ai_beginner_mode(
    payload: SessionRequest,
    service: StudyService = Depends(get_study_service),
):
    return service.generate_beginner_mode(session_id=payload.session_id)


@router.get("/export-session/{kind}")
async def export_session_content(
    kind: str,
    session_id: str | None = None,
    format: str = "txt",
    service: StudyService = Depends(get_study_service),
):
    export_data = service.prepare_export(kind=kind, session_id=session_id, export_format=format)
    if export_data["format"] == "pdf":
        return FileResponse(
            path=str(export_data["path"]),
            media_type="application/pdf",
            filename=export_data["filename"],
        )

    return PlainTextResponse(
        content=export_data["content"],
        headers={"Content-Disposition": f'attachment; filename="{export_data["filename"]}"'},
    )
