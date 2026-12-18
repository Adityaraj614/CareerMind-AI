from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates

from core.ai.client import get_ai_client
from core.ai.embeddings import get_embedding_service
from core.config import settings
from shared.schemas import HealthResponse

router = APIRouter(tags=["Pages & Health"])
templates = Jinja2Templates(directory=str(settings.templates_dir))


@router.get("/health", response_model=HealthResponse)
async def health_check():
    return HealthResponse(
        status="ok",
        environment=settings.app_env,
        storage_backend=settings.storage_backend,
        embedding_device=get_embedding_service().get_device(),
        llm_configured=get_ai_client().is_configured(),
    )


@router.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse(request=request, name="index.html")


@router.get("/study", response_class=HTMLResponse)
async def study(request: Request):
    return templates.TemplateResponse(request=request, name="pages/study.html")


@router.get("/resume", response_class=HTMLResponse)
async def resume(request: Request):
    return templates.TemplateResponse(request=request, name="pages/resume.html")


@router.get("/notes", response_class=HTMLResponse)
async def notes(request: Request):
    return templates.TemplateResponse(request=request, name="pages/notes.html")
