from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from features.notes.schemas import NoteExportRequest
from features.notes.service import NotesService

router = APIRouter(prefix="/api/notes", tags=["Saved Notes"])

_default_notes_service: NotesService | None = None


def get_notes_service() -> NotesService:
    global _default_notes_service
    if _default_notes_service is None:
        _default_notes_service = NotesService()
    return _default_notes_service


@router.get("/status")
async def notes_status():
    return {
        "feature": "notes",
        "implemented": False,
        "export_supported": True,
    }


@router.post("/export-pdf")
async def export_note_pdf(
    payload: NoteExportRequest,
    service: NotesService = Depends(get_notes_service),
):
    pdf_path = service.export_note_pdf(title=payload.title, content=payload.content)
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=pdf_path.name,
    )
