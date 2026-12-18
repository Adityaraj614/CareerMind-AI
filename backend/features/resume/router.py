from fastapi import APIRouter, Depends, File, UploadFile

from features.resume.schemas import ResumeUploadResponse
from features.resume.service import ResumeService

router = APIRouter(tags=["Resume Analyzer"])

_default_resume_service: ResumeService | None = None


def get_resume_service() -> ResumeService:
    global _default_resume_service
    if _default_resume_service is None:
        _default_resume_service = ResumeService()
    return _default_resume_service


@router.post("/upload-resume-pdf", response_model=ResumeUploadResponse)
async def upload_resume_pdf(
    file: UploadFile = File(...),
    service: ResumeService = Depends(get_resume_service),
):
    return service.upload_resume(file=file)
