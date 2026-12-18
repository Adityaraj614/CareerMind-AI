from contextlib import asynccontextmanager
from pathlib import Path
import sys

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from api.router import api_router  # noqa: E402
from core.config import ensure_storage_dirs, settings  # noqa: E402
from core.logging import configure_logging  # noqa: E402
from features.study.repository import StudySessionRepository  # noqa: E402
from shared.exceptions import AppError  # noqa: E402

logger = configure_logging(settings.log_level)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_storage_dirs(settings)
    StudySessionRepository().cleanup_expired_sessions()
    logger.info(
        "CareerMind AI started (env=%s, storage=%s, sessions_dir=%s)",
        settings.app_env,
        settings.storage_backend,
        settings.sessions_dir,
    )
    yield


def create_app() -> FastAPI:
    """Create and configure the CareerMind AI FastAPI application."""
    application = FastAPI(
        title="CareerMind AI",
        description="Modular AI-powered document learning and career workspace",
        lifespan=lifespan,
    )

    if settings.cors_origins:
        application.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=False,
            allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
            allow_headers=["Content-Type", "Authorization"],
        )

    @application.exception_handler(AppError)
    async def app_error_handler(_request: Request, exc: AppError):
        return JSONResponse(status_code=exc.status_code, content={"error": exc.message})

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError):
        logger.debug("Request validation error: %s", exc.errors())
        return JSONResponse(status_code=400, content={"error": "Invalid request payload."})

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception):
        logger.exception("Unhandled server error: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"error": "An internal error occurred. Please try again."},
        )

    application.mount(
        "/static",
        StaticFiles(directory=str(settings.backend_dir / "static")),
        name="static",
    )
    application.include_router(api_router)
    return application


app = create_app()
