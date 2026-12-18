# CareerMind AI — Backend Architecture Refactoring Plan

**Date:** 2026-12-18  
**Status:** Completed (Phases 1–8 implemented and verified; see [`docs/ARCHITECTURE.md`](ARCHITECTURE.md))  
**Scope:** Phase 1 Architecture Inspection & Modular Monolith Refactoring Plan  
**Target Environment:** Existing `dl` Conda environment (Python 3.11.16, FastAPI, PyTorch CUDA/CPU, FAISS, SentenceTransformers)

---

## 1. Phase 1 Findings — Existing Architecture Analysis

### 1.1 Current Backend File Inventory

| File | Lines | Current Responsibilities |
|---|---:|---|
| `backend/app.py` | 916 | FastAPI setup, CORS, lifespan, exception handlers, HTML page routes, `/health`, PDF upload validation, Study session persistence (JSON + FAISS), chunk selection, RAG orchestration, Summary/Exam/Beginner endpoints, text export formatting, Resume upload route |
| `backend/ai/llm.py` | 431 | Groq OpenAI-compatible client (`GroqLLMProvider`), context truncation, chat history formatting, JSON fence parsing, Study-specific prompts (`generate_rag_response`, `generate_summary`, `generate_exam_notes`, `generate_beginner_mode`), Study schema normalizers |
| `backend/ai/rag.py` | 177 | Lazy SentenceTransformer loader (`all-MiniLM-L6-v2`) with CUDA/CPU fallback, PDF text extraction (`pypdf`), text cleaning, embedding generation, FAISS indexing & retrieval |
| `backend/ai/chunking/*` | 338 | `basic_chunker.py` (28), `medium_chunker.py` (91), `high_chunker.py` (219) |
| `backend/ai/pdf_export.py` | 30 | ReportLab PDF export utility (`export_text_to_pdf`) |
| `backend/ai/resume_matcher.py` | 7 | Incomplete stub (`match_resume_to_job` returns placeholder dict) |
| `backend/ai/notes.py` | 5 | Incomplete stub (`generate_notes` returns placeholder string) |
| `backend/config.py` | 87 | Environment settings, storage paths, CORS, LLM/embedding config, logging |

### 1.2 Responsibilities Combined in Large Files

1. **`backend/app.py` (God Module):** Mixes four distinct architectural layers in one 916-line file:
   - Application bootstrap (FastAPI instance, middleware, static files, Jinja2 templates, error handlers).
   - Infrastructure / persistence (UUID session directory management, JSON read/write, FAISS disk I/O, session expiration cleanup).
   - Study Assistant business logic (upload orchestration, chunking mode dispatch, generation chunk selection, follow-up query enrichment, export formatting).
   - HTTP endpoints for Study, Resume, and HTML pages.
2. **`backend/ai/llm.py`:** Mixes generic LLM provider transport (`GroqLLMProvider`, timeouts, retries, fallback) with Study-specific prompts and Study-specific JSON normalizers (`normalize_exam_notes`, `normalize_beginner_guide`). Future features (Resume Analyzer, Saved Notes) cannot use the LLM client without importing Study prompt code.
3. **`backend/ai/rag.py`:** Mixes cross-cutting document utilities (`extract_text_from_pdf`, `clean_text`) and embedding infrastructure (`get_embedding_model`, `generate_embeddings`) with Study-specific FAISS vector retrieval (`create_faiss_index`, `search_similar_chunks`).

### 1.3 Reusable vs. Feature-Specific Components

| Category | Components | Target Home |
|---|---|---|
| **Shared Core Infrastructure** | Settings/env config, logging, LLM client interface, provider registry (`groq`, extensible `gemini`/`ollama`), model config, fallback handling, embedding engine, prompt management, JSON/text parsers | `backend/core/` & `backend/core/ai/` |
| **Shared Non-AI Utilities** | PDF signature/size validation, `pypdf` extraction, `clean_text`, ReportLab PDF export, safe JSON/file helpers, domain exceptions, shared error/health schemas | `backend/shared/` |
| **Study Assistant** | Basic/Medium/High chunkers, FAISS index & retrieval, generation chunk selection, Study prompts & normalizers, UUID session repository, Study service & endpoints | `backend/features/study/` |
| **Resume Analyzer** | Resume upload handling, `resume_matcher.py` stub (clearly marked incomplete), Resume schemas & router | `backend/features/resume/` |
| **Saved Notes** | `notes.py` stub, notes schemas, export integration, Notes router | `backend/features/notes/` |
| **App Routing & Pages** | Central API router aggregation, `/health`, Jinja2 page routes (`/`, `/study`, `/resume`, `/notes`) | `backend/api/` & `backend/app.py` |

### 1.4 Duplicated Logic & Unnecessary Coupling

- **Duplicated File Validation & Storage:** PDF upload validation and file saving patterns are shared across Study and Resume (`_validate_pdf_upload`, `os.makedirs`, UUID filename prefixing).
- **Duplicated JSON/Cache Boilerplate:** `save_session_json`, `load_chunks`, `load_chat_history`, `load_cache` repeat JSON error-handling patterns; `/generate-exam-notes` and `/generate-beginner-mode` duplicate context loading -> LLM call -> JSON parse -> normalize -> cache flow.
- **Coupling:**
  - `llm.py` imports `config` globals directly at top level and embeds Study prompts inside the provider module.
  - `tests/test_api_sessions.py` directly monkeypatches module attributes on `app.py` (`SESSIONS_DIR`, `generate_embeddings`, `search_similar_chunks`, `generate_rag_response`), because business logic lives inside route handlers.
  - Importing `app.py` pulls in all features and AI modules simultaneously rather than isolating feature boundaries.

### 1.5 Incomplete / Placeholder Implementations (Preserved Honestly)

- **Resume Analyzer:** `backend/ai/resume_matcher.py` returns a static placeholder dict (`"Resume matching is not implemented yet."`); `backend/templates/resume.html` and `backend/static/app.js` contain static mock UI cards and a `setTimeout` animation. During refactoring, existing upload endpoint behavior will be moved into `backend/features/resume/` without faking AI matching.
- **Saved Notes:** `backend/ai/notes.py` returns `"Notes generation is not implemented yet."`; `backend/templates/notes.html` shows static sample cards. It will be isolated into `backend/features/notes/` and wired to shared PDF/text export utilities without fabricating AI features.

### 1.6 Refactoring vs. Bug Fixes

The major functional bugs (FAISS `-1` index, conversation history missing from RAG, `medium_chunker` empty chunk, `high_chunker` bounds, lazy model/LLM initialization, session isolation, XSS in `app.js`) have already been resolved and verified by 19 passing tests. This refactor is **structural**: separating layers and boundaries while preserving 100% of repaired functionality and existing HTTP contracts.

---

## 2. Proposed Modular Monolith Folder Structure

```
ai-document-chatbot/
├── backend/
│   ├── __init__.py
│   ├── app.py                         # Thin FastAPI entrypoint (creates app, middleware, static, lifespan, mounts api_router)
│   ├── requirements.txt               # Points to ../requirements.txt
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py                  # Settings dataclass/object + env loading + storage dir creation
│   │   ├── logging.py                 # Centralized logging setup
│   │   └── ai/
│   │       ├── __init__.py
│   │       ├── types.py               # LLMMessage, LLMRequest, LLMResponse, ProviderConfig, AITaskConfig
│   │       ├── exceptions.py          # LLMProviderError, EmbeddingError, ResponseParseError
│   │       ├── client.py              # Unified AIClient (provider selection, retries, timeouts, fallback chain)
│   │       ├── embeddings.py          # Shared EmbeddingService (lazy SentenceTransformer, GPU/CPU auto + fallback)
│   │       ├── prompts.py             # PromptTemplate helper & shared chat history formatting
│   │       ├── parsers.py             # parse_json_response, truncate_context
│   │       └── providers/
│   │           ├── __init__.py
│   │           ├── base.py            # BaseLLMProvider ABC / Protocol
│   │           ├── groq.py            # GroqProvider (OpenAI-compatible Groq implementation)
│   │           ├── gemini.py          # GeminiProvider (extensible adapter stub, raises clear config error if unused)
│   │           └── ollama.py          # OllamaProvider (extensible local adapter stub)
│   ├── shared/
│   │   ├── __init__.py
│   │   ├── exceptions.py              # AppError, ValidationError, NotFoundError, PDFProcessingError
│   │   ├── files.py                   # Safe JSON I/O, filename sanitization, path containment checks
│   │   ├── pdf.py                     # PDF upload validation, pypdf text extraction, text cleaning
│   │   ├── export.py                  # ReportLab export_text_to_pdf & downloadable text helpers
│   │   └── schemas.py                 # ErrorResponse, HealthResponse
│   ├── api/
│   │   ├── __init__.py
│   │   ├── router.py                  # Central FastAPI APIRouter combining pages, health, and feature routers
│   │   └── pages.py                   # Jinja2 HTML page routes (/, /study, /resume, /notes) + /health
│   ├── features/
│   │   ├── __init__.py
│   │   ├── study/
│   │   │   ├── __init__.py
│   │   │   ├── router.py              # Study HTTP endpoints (preserving existing paths)
│   │   │   ├── service.py             # StudyService (upload, RAG chat, summary, exam, beginner, export)
│   │   │   ├── repository.py          # StudySessionRepository (UUID sessions, chunks, FAISS index, history, cache)
│   │   │   ├── schemas.py             # AskQuestionRequest, SessionRequest, StudyUploadResponse, etc.
│   │   │   ├── models.py              # StudySessionMetadata, RetrievedChunk, SourceCitation
│   │   │   ├── prompts.py             # Study-specific RAG/Summary/Exam/Beginner prompt templates & normalizers
│   │   │   ├── rag.py                 # Study FAISS index creation, search_similar_chunks, chunk selection, follow-up query builder
│   │   │   └── chunking/
│   │   │       ├── __init__.py
│   │   │       ├── basic_chunker.py
│   │   │       ├── medium_chunker.py
│   │   │       └── high_chunker.py
│   │   ├── resume/
│   │   │   ├── __init__.py
│   │   │   ├── router.py              # POST /upload-resume-pdf (+ future resume analysis routes)
│   │   │   ├── service.py             # ResumeService (upload validation + matcher delegation)
│   │   │   ├── schemas.py             # ResumeUploadResponse, ResumeMatchResponse
│   │   │   └── matcher.py             # Migrated resume_matcher.py (honest incomplete status preserved)
│   │   └── notes/
│   │       ├── __init__.py
│   │       ├── router.py              # Notes feature API endpoints (e.g., /api/notes/export)
│   │       ├── service.py             # NotesService (migrated notes.py + shared export integration)
│   │       └── schemas.py             # NoteExportRequest, NoteResponse
│   ├── static/                        # Preserved frontend assets
│   ├── templates/                     # Preserved Jinja2 templates
│   ├── uploads/
│   └── tests/                         # Organized unit, boundary, and API integration tests
│       ├── conftest.py
│       ├── core/
│       │   ├── test_ai_client.py      # Provider selection, fallback, timeout/error handling
│       │   ├── test_embeddings.py     # GPU/CPU fallback & lazy loading
│       │   └── test_parsers.py
│       └── features/
│           ├── test_study_chunking.py
│           ├── test_study_rag.py
│           ├── test_study_service.py
│           ├── test_study_api.py
│           ├── test_resume_isolation.py
│           └── test_notes_isolation.py
├── docs/
│   ├── ARCHITECTURE.md
│   ├── ARCHITECTURE_REFACTOR_PLAN.md
│   ├── DEPLOYMENT.md
│   └── PROJECT_AUDIT.md
├── .env.example
├── pytest.ini                         # Sets pythonpath = backend and testpaths = backend/tests
├── requirements.txt
└── requirements-dev.txt
```

---

## 3. Shared AI Core Design (`backend/core/ai/`)

### 3.1 Clean Interface & Provider Abstraction

```
Feature Service (StudyService / ResumeService / NotesService)
        │  calls AIClient.generate(LLMRequest)
        ▼
AIClient (backend/core/ai/client.py)
  ├── Resolves provider by task config or app default (e.g., "groq")
  ├── Applies timeout, max_tokens, temperature, json_mode
  ├── Handles optional fallback provider/model chain on transient failures
  └── Delegates to BaseLLMProvider
        ├── GroqProvider   (active implementation using OpenAI-compatible Groq API)
        ├── GeminiProvider (registered adapter interface for future activation)
        └── OllamaProvider (registered adapter interface for future local LLM activation)
```

- **Feature Independence:** Feature services construct `PromptTemplate` / `LLMRequest` objects with their own prompts, system instructions, temperature, and `json_mode` flags—without importing `openai`, Groq URLs, or provider SDKs.
- **Embeddings Separation:** `EmbeddingService` (`backend/core/ai/embeddings.py`) handles `SentenceTransformer` lifecycle and device selection (`cuda` with `cpu` fallback), completely decoupled from `AIClient` and from Study's FAISS vector store.
- **RAG Separation:** Only `features/study/` owns FAISS indexing and document retrieval (`features/study/rag.py`). Resume and Notes can use `AIClient` and/or `EmbeddingService` directly without being forced into FAISS RAG.

---

## 4. Dependency Relationships & Boundary Rules

1. **`backend/app.py` -> `backend/api/`, `backend/core/`** (app wiring only).
2. **`backend/api/` -> `backend/features/*/router.py`, `backend/core/`**.
3. **`backend/features/<name>/` -> `backend/core/`, `backend/shared/`** only.
4. **Strict Feature Isolation Rule:** No feature (`study`, `resume`, `notes`) may import from another feature (`features.study` never imports `features.resume` or `features.notes`, and vice versa). Importing one feature's router/service must never initialize another feature's models or storage.
5. **`backend/core/` -> standard library + third-party SDKs only** (never imports `backend/features/` or `backend/api/`).
6. **`backend/shared/` -> standard library + `backend/core/` config/exceptions** (never imports `backend/features/`).

---

## 5. Incremental Migration Sequence

1. **Step 1 — Core & Shared Foundations (No Route Changes Yet):**
   - Create `backend/core/config.py`, `backend/core/logging.py`, `backend/core/ai/*` (types, exceptions, providers, client, embeddings, prompts, parsers), and `backend/shared/*` (exceptions, files, pdf, export, schemas).
   - Keep existing `backend/config.py` and `backend/ai/*` temporarily as thin re-exports if needed during transition.
2. **Step 2 — Study Feature Module (`backend/features/study/`):**
   - Move `chunking/` into `features/study/chunking/`.
   - Extract `StudySessionRepository` (`repository.py`), `rag.py` (FAISS + retrieval), `prompts.py` (Study prompts + normalizers), `schemas.py`, `models.py`, `service.py`, and `router.py`.
3. **Step 3 — Resume & Notes Feature Modules (`backend/features/resume/`, `backend/features/notes/`):**
   - Move `resume_matcher.py` and `/upload-resume-pdf` into `features/resume/`.
   - Move `notes.py` and note export logic into `features/notes/` using `shared/export.py`.
4. **Step 4 — Centralized API Router & Thin Entrypoint (`backend/api/`, `backend/app.py`):**
   - Create `backend/api/pages.py` and `backend/api/router.py`.
   - Slim `backend/app.py` down to app creation, middleware, exception handlers, static mounting, and router inclusion.
   - Remove obsolete legacy files (`backend/config.py`, `backend/ai/`).
5. **Step 5 — Frontend Compatibility Verification:**
   - Verify all existing endpoints (`/`, `/study`, `/resume`, `/notes`, `/health`, `/upload-study-pdf`, `/ask-question`, `/generate-summary`, `/generate-exam-notes`, `/generate-beginner-mode`, `/session-cache/{cache_name}`, `/sessions`, `/sessions/{session_id}`, `/session-metadata`, `/chat-history`, `/export-session/{kind}`, `/upload-resume-pdf`) remain identical so `backend/static/app.js` works with zero breaking changes.
6. **Step 6 — Test Migration & Boundary Tests (`backend/tests/`, `pytest.ini`):**
   - Migrate existing tests from `tests/` into `backend/tests/core/` and `backend/tests/features/`.
   - Add tests for `AIClient` provider selection/fallback, isolated feature imports (importing `resume` does not trigger `study` or `torch`), and service-level unit tests.
7. **Step 7 — Documentation (`docs/ARCHITECTURE.md`, `README.md`, `docs/DEPLOYMENT.md`):**
   - Document final folder structure, shared AI core, adding a provider, adding a feature, test commands, and startup commands.

---

## 6. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **Broken `uvicorn` entrypoints (`uvicorn backend.app:app` vs `cd backend && uvicorn app:app`)** | Server fails to start in local or deployed setups | Add `backend/__init__.py` and ensure `backend/app.py` resolves `backend` package path cleanly for both invocation styles; standardize docs on `uvicorn backend.app:app`. |
| **Circular imports between `core`, `shared`, and `features`** | ImportError on startup or test collection | Enforce one-way dependency DAG (`api` -> `features` -> `core`/`shared`). Keep `core` free of feature imports. |
| **Existing API / Frontend contract drift** | Study Workspace buttons or session switching break | Keep all existing URL paths, HTTP methods, status codes, and JSON field names unchanged in `features/*/router.py`. |
| **Test suite breakage from monkeypatching `app.py` globals** | Tests fail after logic moves from `app.py` to `StudyService`/`StudySessionRepository` | Use FastAPI dependency overrides or clean service/repository injection in `features/study/router.py`, and update test fixtures to target the new modular boundaries while preserving all assertions. |
| **Accidental eager loading of PyTorch/SentenceTransformer** | Slow tests or cross-feature side effects | Keep `EmbeddingService` strictly lazy and verify via boundary tests that importing `resume` or `notes` never imports `torch` or `sentence_transformers`. |
| **Overengineering** | Excess boilerplate slows future feature additions | Keep a pragmatic modular monolith: plain Pydantic schemas, straightforward service classes, no unnecessary ORM/event-bus abstractions. |
