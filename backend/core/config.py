import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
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


@dataclass(frozen=True)
class Settings:
    """Centralized application settings loaded from environment variables."""

    app_env: str
    is_production: bool
    log_level: str

    backend_dir: Path
    project_root: Path
    frontend_dir: Path
    templates_dir: Path
    static_dir: Path
    storage_backend: str
    storage_dir: Path
    sessions_dir: Path
    uploads_dir: Path
    indexes_dir: Path
    exports_dir: Path

    session_expiry_hours: int
    max_pdf_size_mb: int
    max_pdf_size_bytes: int
    allowed_pdf_content_types: frozenset[str] = field(
        default_factory=lambda: frozenset({
            "application/pdf",
            "application/x-pdf",
            "application/octet-stream",
        })
    )
    cors_origins: list[str] = field(default_factory=list)

    embedding_model_name: str = "all-MiniLM-L6-v2"
    embedding_device: str = "auto"
    rag_top_k: int = 5
    max_context_chars: int = 12000
    max_history_turns: int = 6

    ai_provider: str = "groq"
    ai_model: str = "llama-3.1-8b-instant"
    ai_fallback_model: str = ""
    ai_timeout_seconds: float = 30.0
    ai_max_tokens: int = 1400

    groq_api_key: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"

    nvidia_api_key: str = ""
    nvidia_base_url: str = "https://integrate.api.nvidia.com/v1"
    nvidia_model: str = "nvidia/nemotron-3-ultra-550b-a55b"


def load_settings() -> Settings:
    """Build a Settings instance from the current environment."""
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    is_production = app_env == "production"
    frontend_dir = Path(os.getenv("FRONTEND_DIR", str(PROJECT_ROOT / "frontend"))).resolve()
    templates_dir = Path(os.getenv("TEMPLATES_DIR", str(frontend_dir / "templates"))).resolve()
    static_dir = Path(os.getenv("STATIC_DIR", str(frontend_dir / "static"))).resolve()

    storage_dir = Path(os.getenv("STORAGE_DIR", str(PROJECT_ROOT / "data"))).resolve()
    sessions_dir = Path(os.getenv("SESSIONS_DIR", str(storage_dir / "sessions"))).resolve()
    uploads_dir = Path(os.getenv("UPLOADS_DIR", str(storage_dir / "uploads"))).resolve()
    indexes_dir = Path(os.getenv("INDEXES_DIR", str(storage_dir / "indexes"))).resolve()
    exports_dir = Path(os.getenv("EXPORTS_DIR", str(storage_dir / "exports"))).resolve()

    default_cors = [] if is_production else ["http://localhost:8000", "http://127.0.0.1:8000"]
    max_pdf_size_mb = _get_int_env("MAX_PDF_SIZE_MB", 20, minimum=1)

    ai_provider = os.getenv("AI_PROVIDER", "groq").strip().lower()
    groq_model = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant").strip()
    nvidia_model = (
        os.getenv("NVIDIA_MODEL", "").strip()
        or os.getenv("AI_MODEL", "").strip()
        or "nvidia/nemotron-3-ultra-550b-a55b"
    )
    default_provider_model = nvidia_model if ai_provider == "nvidia" else groq_model
    ai_model = os.getenv("AI_MODEL", "").strip() or default_provider_model
    groq_fallback = os.getenv("GROQ_FALLBACK_MODEL", "").strip()
    ai_fallback = os.getenv("AI_FALLBACK_MODEL", "").strip() or (groq_fallback if ai_provider == "groq" else "")

    return Settings(
        app_env=app_env,
        is_production=is_production,
        log_level=os.getenv("LOG_LEVEL", "INFO").strip().upper(),
        backend_dir=BACKEND_DIR,
        project_root=PROJECT_ROOT,
        frontend_dir=frontend_dir,
        templates_dir=templates_dir,
        static_dir=static_dir,
        storage_backend=os.getenv("STORAGE_BACKEND", "filesystem").strip().lower(),
        storage_dir=storage_dir,
        sessions_dir=sessions_dir,
        uploads_dir=uploads_dir,
        indexes_dir=indexes_dir,
        exports_dir=exports_dir,
        session_expiry_hours=_get_int_env("SESSION_EXPIRY_HOURS", 24 if is_production else 2, minimum=1),
        max_pdf_size_mb=max_pdf_size_mb,
        max_pdf_size_bytes=max_pdf_size_mb * 1024 * 1024,
        cors_origins=_get_list_env("CORS_ORIGINS", default_cors),
        embedding_model_name=os.getenv("EMBEDDING_MODEL_NAME", "all-MiniLM-L6-v2").strip(),
        embedding_device=os.getenv("EMBEDDING_DEVICE", "auto").strip().lower(),
        rag_top_k=_get_int_env("RAG_TOP_K", 5, minimum=1),
        max_context_chars=_get_int_env("MAX_CONTEXT_CHARS", 12000, minimum=1000),
        max_history_turns=_get_int_env("MAX_HISTORY_TURNS", 6, minimum=1),
        ai_provider=ai_provider,
        ai_model=ai_model,
        ai_fallback_model=ai_fallback,
        ai_timeout_seconds=_get_float_env(
            "AI_TIMEOUT_SECONDS",
            _get_float_env("LLM_TIMEOUT_SECONDS", 30.0, minimum=1.0),
            minimum=1.0,
        ),
        ai_max_tokens=_get_int_env(
            "AI_MAX_TOKENS",
            _get_int_env("LLM_MAX_TOKENS", 1400, minimum=128),
            minimum=128,
        ),
        groq_api_key=os.getenv("GROQ_API_KEY", "").strip(),
        groq_base_url=os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").strip(),
        nvidia_api_key=os.getenv("NVIDIA_API_KEY", "").strip(),
        nvidia_base_url=os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1").strip(),
        nvidia_model=nvidia_model,
    )


settings = load_settings()


def ensure_storage_dirs(cfg: Settings | None = None) -> None:
    """Create required writable directories if they do not exist."""
    active = cfg or settings
    active.sessions_dir.mkdir(parents=True, exist_ok=True)
    active.uploads_dir.mkdir(parents=True, exist_ok=True)
    active.indexes_dir.mkdir(parents=True, exist_ok=True)
    active.exports_dir.mkdir(parents=True, exist_ok=True)
