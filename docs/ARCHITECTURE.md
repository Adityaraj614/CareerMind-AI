# CareerMind AI — Architecture

CareerMind AI uses a **separated top-level `frontend/`, `backend/`, and `data/` layout** with a **modular monolith** backend.

---

## 1. Folder Structure

```text
CareerMind-AI/
├── backend/
│   ├── app.py                         # Thin FastAPI entrypoint (middleware, error handlers, /static mount, router)
│   ├── api/
│   │   ├── pages.py                   # Serves frontend Jinja2 HTML pages + /health
│   │   └── router.py                  # Central APIRouter aggregating pages and feature routers
│   ├── core/
│   │   ├── config.py                  # Project-root-derived paths & environment-based Settings
│   │   ├── logging.py                 # Centralized application logging
│   │   └── ai/
│   │       ├── client.py              # Unified AIClient (provider selection, fallback chain)
│   │       ├── embeddings.py          # Lazy EmbeddingService (SentenceTransformer, GPU/CPU auto + fallback)
│   │       ├── exceptions.py          # AIError, LLMProviderError, ProviderNotConfiguredError, EmbeddingError, ResponseParseError
│   │       ├── parsers.py             # parse_json_response, truncate_context
│   │       ├── prompts.py             # PromptTemplate, format_chat_history
│   │       ├── types.py               # LLMMessage, LLMRequest, LLMResponse, AITaskConfig
│   │       └── providers/
│   │           ├── base.py            # BaseLLMProvider abstract contract
│   │           ├── groq.py            # GroqProvider (OpenAI-compatible Groq implementation)
│   │           └── nvidia.py          # NVIDIAProvider (OpenAI-compatible NVIDIA Nemotron implementation)
│   ├── features/
│   │   ├── study/                     # Study Assistant (chunking, FAISS RAG, prompts, session repo, service, router)
│   │   ├── resume/                    # Resume Analyzer (validated PDF upload; matching stub)
│   │   └── notes/                     # Saved Notes (status & PDF export; generation stub)
│   ├── shared/                        # PDF validation/extraction/cleaning, ReportLab export, safe file helpers, schemas, exceptions
│   └── tests/                         # Core & feature pytest suite
├── frontend/
│   ├── templates/
│   │   ├── base.html                  # Shared layout & static asset links
│   │   ├── index.html                 # Home page (/)
│   │   └── pages/
│   │       ├── study.html             # Study Workspace (/study)
│   │       ├── resume.html            # Resume Analyzer (/resume)
│   │       └── notes.html             # Saved Notes (/notes)
│   ├── static/
│   │   ├── css/style.css              # Application stylesheet
│   │   ├── js/app.js                  # Frontend state, session handling, and API fetch calls
│   │   └── assets/                    # Static media assets
│   └── README.md
├── data/
│   ├── uploads/                       # Temporary upload staging
│   ├── sessions/                      # UUID Study sessions (metadata, chunks, FAISS index, chat history, source PDF)
│   ├── indexes/                       # Standalone index storage directory
│   └── exports/                       # Generated PDF/text exports
└── docs/
```

---

## 2. Frontend ↔ Backend Communication

1. **Path Resolution (`backend/core/config.py`):**
   `PROJECT_ROOT` is computed from `Path(__file__).resolve().parent.parent.parent`, so `frontend/templates`, `frontend/static`, and `data/` resolve reliably on Windows and Linux regardless of the terminal's working directory.
2. **HTML & Asset Serving:**
   - `backend/app.py` mounts `frontend/static/` at `/static`.
   - `backend/api/pages.py` serves `index.html`, `pages/study.html`, `pages/resume.html`, and `pages/notes.html` via Jinja2.
   - `frontend/templates/base.html` loads `/static/css/style.css` and `/static/js/app.js`.
3. **REST API Interaction:**
   - Frontend JavaScript (`frontend/static/js/app.js`) communicates with backend feature routers via `fetch()` using relative endpoints (`/upload-study-pdf`, `/ask-question`, `/generate-summary`, `/generate-exam-notes`, `/generate-beginner-mode`, `/sessions`, `/session-metadata`, `/session-cache/{cache_name}`, `/chat-history`, `/export-session/{kind}`, `/upload-resume-pdf`, `/api/notes/*`).
   - Frontend code does not depend on internal backend directory structure.

---

## 3. Dependency Boundaries

1. **`backend/app.py`** creates the FastAPI app, registers CORS & exception handlers, mounts `frontend/static/`, and includes `api.router.api_router`.
2. **`backend/api/`** aggregates `pages_router` and feature routers (`study`, `resume`, `notes`).
3. **`backend/features/<feature>/`** contains `router.py`, `service.py`, `schemas.py`, and feature-specific helpers.
   - Features may import from `core.*` and `shared.*`.
   - **Features must never import from each other.** Importing `features.resume` or `features.notes` does not initialize `features.study`, `faiss`, or `torch`.
4. **`backend/core/`** and **`backend/shared/`** never import from `features/` or `api/`.

---

## 4. Shared AI Core (`backend/core/ai/`)

Feature services never import provider SDKs (`openai`, etc.) or hardcode model strings directly:

1. **Prompt Construction:** Features define `PromptTemplate` instances and `AITaskConfig`.
2. **Unified Client (`AIClient`):** Features call `ai_client.generate_text(messages, task_config)` or `ai_client.generate(LLMRequest(...))`.
3. **Provider Resolution & Fallback:** `AIClient` resolves `request.provider` or `settings.ai_provider` (`"nvidia"` or `"groq"`) lazily via registered factories, and can fall back across `fallback_providers` if explicitly configured.
4. **Embeddings (`EmbeddingService`):** Decoupled from `AIClient` and Study's FAISS store; loads `SentenceTransformer` lazily with CUDA GPU detection and CPU fallback.

---

## 5. Adding a New AI Provider

1. Create `backend/core/ai/providers/<provider_name>.py` implementing `BaseLLMProvider` (`is_configured()` and `generate()`).
2. Add provider credentials/settings in `backend/core/config.py` and `.env.example`.
3. Register a lazy factory in `AIClient.__init__` (`self._factories["<name>"] = ...`).
4. Activate via `AI_PROVIDER=<name>` or `AITaskConfig(provider="<name>")`.

---

## 6. Adding a New Feature

1. Create `backend/features/<new_feature>/` (`__init__.py`, `schemas.py`, `service.py`, `router.py`).
2. Add any new HTML page template under `frontend/templates/pages/` (extending `base.html`) and wire its route in `backend/api/pages.py`.
3. Register the feature API router in `backend/api/router.py`.
4. Add unit and isolation tests under `backend/tests/features/`.

---

## 7. Running Tests & Starting the Server

```bash
# Run the full test suite (configured via pytest.ini)
pytest -v

# Start the development server from the repository root
uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
```
