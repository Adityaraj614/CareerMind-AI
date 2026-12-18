import logging
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

# Load .env from project root first, then backend/ as fallback (without overriding existing env vars)
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BACKEND_DIR / ".env")


def _get_int_env(name: str, default: int, minimum: int = 1) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return max(minimum, int(raw))
    except ValueError:
        return default


def _get_float_env(name: str, default: float, minimum: float = 0.1) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return max(minimum, float(raw))
    except ValueError:
        return default


def _get_list_env(name: str, default: list[str]) -> list[str]:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return items or default


APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").strip().upper()

# Storage configuration (configurable for persistent volumes in deployment)
STORAGE_BACKEND = os.getenv("STORAGE_BACKEND", "filesystem").strip().lower()
_default_storage_root = PROJECT_ROOT / "database"
STORAGE_DIR = Path(os.getenv("STORAGE_DIR", str(_default_storage_root))).resolve()
SESSIONS_DIR = Path(os.getenv("SESSIONS_DIR", str(STORAGE_DIR / "sessions"))).resolve()
UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", str(BACKEND_DIR / "uploads"))).resolve()
EXPORTS_DIR = Path(os.getenv("EXPORTS_DIR", str(PROJECT_ROOT / "exports"))).resolve()

# Session & upload limits
SESSION_EXPIRY_HOURS = _get_int_env("SESSION_EXPIRY_HOURS", 24 if IS_PRODUCTION else 2, minimum=1)
MAX_PDF_SIZE_MB = _get_int_env("MAX_PDF_SIZE_MB", 20, minimum=1)
MAX_PDF_SIZE_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024
ALLOWED_PDF_CONTENT_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "application/octet-stream",
}

# CORS configuration
DEFAULT_CORS_ORIGINS = (
    []
    if IS_PRODUCTION
    else ["http://localhost:8000", "http://127.0.0.1:8000"]
)
CORS_ORIGINS = _get_list_env("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)

# Embedding & RAG configuration
EMBEDDING_MODEL_NAME = os.getenv("EMBEDDING_MODEL_NAME", "all-MiniLM-L6-v2").strip()
EMBEDDING_DEVICE = os.getenv("EMBEDDING_DEVICE", "auto").strip().lower()
RAG_TOP_K = _get_int_env("RAG_TOP_K", 5, minimum=1)
MAX_CONTEXT_CHARS = _get_int_env("MAX_CONTEXT_CHARS", 12000, minimum=1000)
MAX_HISTORY_TURNS = _get_int_env("MAX_HISTORY_TURNS", 6, minimum=1)

# LLM / Groq configuration
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_BASE_URL = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant").strip()
GROQ_FALLBACK_MODEL = os.getenv("GROQ_FALLBACK_MODEL", "").strip()
LLM_TIMEOUT_SECONDS = _get_float_env("LLM_TIMEOUT_SECONDS", 30.0, minimum=1.0)
LLM_MAX_TOKENS = _get_int_env("LLM_MAX_TOKENS", 1400, minimum=128)


def ensure_storage_dirs() -> None:
    """Create required writable directories if they do not exist."""
    SESSIONS_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)


def configure_logging() -> logging.Logger:
    """Configure application-wide logging once."""
    level = getattr(logging, LOG_LEVEL, logging.INFO)
    root_logger = logging.getLogger()
    if not root_logger.handlers:
        logging.basicConfig(
            level=level,
            format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        )
    else:
        root_logger.setLevel(level)
    return logging.getLogger("careermind")
