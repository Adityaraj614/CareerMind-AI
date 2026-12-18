from fastapi import APIRouter

from api.pages import router as pages_router
from features.notes.router import router as notes_router
from features.resume.router import router as resume_router
from features.study.router import router as study_router

api_router = APIRouter()
api_router.include_router(pages_router)
api_router.include_router(study_router)
api_router.include_router(resume_router)
api_router.include_router(notes_router)
