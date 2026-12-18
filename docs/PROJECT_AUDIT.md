# CareerMind AI — Complete Repository Audit

**Audit Date:** 2026-12-18  
**Audited Branch:** `main` (commit `6e75e29`, clean working tree)  
**Scope:** Full inspection of backend, frontend, AI/RAG modules, dependencies, configuration, security, and deployment readiness.

> **Status Legend:** `WORKING` · `PARTIALLY WORKING` · `BROKEN` · `NOT IMPLEMENTED` · `NEEDS VERIFICATION`

---

## 1. Current Project Architecture

CareerMind AI is a monolithic FastAPI web application serving server-rendered Jinja2 HTML templates and a vanilla JavaScript single-page workspace for the Study Assistant.

```
ai-document-chatbot/
├── README.md
├── .gitignore
├── backend/
│   ├── app.py                     # FastAPI app, routes, session persistence, RAG orchestration
│   ├── requirements.txt           # Unpinned, incomplete/duplicated dependency list
│   ├── ai/
│   │   ├── llm.py                 # Groq OpenAI-compatible client & prompt builders
│   │   ├── rag.py                 # PDF extraction, cleaning, MiniLM embeddings, FAISS index & search
│   │   ├── notes.py               # Stub (unimplemented)
│   │   ├── pdf_export.py          # Stub (unimplemented)
│   │   ├── resume_matcher.py      # Stub (unimplemented)
│   │   └── chunking/
│   │       ├── basic_chunker.py   # Fixed-size character chunking (no overlap)
│   │       ├── medium_chunker.py  # Paragraph/bullet accumulation chunking with section overlap
│   │       └── high_chunker.py    # Heuristic line-length heading chunking (no size cap)
│   ├── static/
│   │   ├── app.js                 # Frontend state, session management, Study Workspace UI (~3,763 lines)
│   │   └── style.css              # Dark editorial theme styling (~2,723 lines)
│   ├── templates/
│   │   ├── base.html              # Shared layout & navbar
│   │   ├── index.html             # Landing page
│   │   ├── study.html             # Study Workspace shell
│   │   ├── resume.html            # Resume Analyzer UI (static mock results)
│   │   └── notes.html             # Saved Notes UI (static mock cards)
│   └── uploads/                   # Temporary PDF upload directory
├── database/sessions/<uuid>/      # Runtime local filesystem session storage (gitignored)
├── exports/                       # Empty placeholder directory
└── generated_notes/               # Empty placeholder directory
```

### Current Study Workspace Data Flow

1. **Upload & Index (`POST /upload-study-pdf`):** Saves PDF temporarily to `backend/uploads/`, extracts text via `pypdf.PdfReader`, cleans text, splits into chunks (`basic` / `medium` / `high`), encodes chunks with `sentence-transformers/all-MiniLM-L6-v2` (CUDA if available, else CPU), builds `faiss.IndexFlatL2`, saves `chunks.json`, `faiss.index`, and `metadata.json` under `database/sessions/<uuid>/`, then deletes the uploaded PDF.
2. **RAG Chat (`POST /ask-question`):** Loads `chunks.json` and `faiss.index`, runs `search_similar_chunks(..., top_k=5)`, formats context, calls Groq (`llama-3.1-8b-instant`), appends to `chat_history.json`, and returns answer + unique source metadata.
3. **Summary / Exam Notes / Beginner Mode (`POST /generate-summary`, `/generate-exam-notes`, `/generate-beginner-mode`):** Checks session JSON cache (`summary.json`, `exam_notes.json`, `beginner_mode.json`); on miss, selects representative chunks by processing mode, calls Groq, parses JSON (for Exam Notes and Beginner Mode), caches result, and returns payload.

---

## 2. Feature & Component Status Matrix

| Component / Feature | Status | Evidence & Notes |
|---|---|---|
| Home Page (`GET /`) | `NEEDS VERIFICATION` | Template exists (`index.html`), depends on FastAPI running from `backend/` directory. |
| Study Workspace Page (`GET /study`) | `NEEDS VERIFICATION` | Template (`study.html`) and JS (`app.js`) implemented, runtime execution pending env check. |
| PDF Upload & Validation (`POST /upload-study-pdf`) | `PARTIALLY WORKING` | Checks `content_type` and 20 MB limit, but lacks magic-byte/extension check, corrupt/encrypted PDF `try/except`, and cleanup on error exits. |
| PDF Text Extraction (`extract_text_from_pdf`) | `PARTIALLY WORKING` | Uses `pypdf.PdfReader` page loop; crashes unhandled on corrupted/encrypted/missing PDFs. |
| Text Cleaning (`clean_text`) | `PARTIALLY WORKING` | Normalizes `\r` and collapses intra-line whitespace while preserving `\n\n`; does not strip control/null characters or de-hyphenate line breaks. |
| Basic Chunking (`basic_chunking`) | `PARTIALLY WORKING` | Fixed-size 500-char slicing works, but **overlap is not implemented** (`start += chunk_size`). |
| Medium Chunking (`medium_chunking`) | `BROKEN` | Paragraph/bullet splitter has two edge-case bugs: emits empty string `""` if a single paragraph > `max_chunk_size`, and `overlap_sections=0` slices `[-0:]` (copies entire chunk). |
| High Chunking (`high_chunking`) | `BROKEN` | Naive line-length heading heuristic without max-chunk size bounds (chunks can exceed MiniLM 256-token limit and LLM limits); lacks `subsection`/semantic splitting; short non-heading lines fracture into tiny chunks. |
| Embedding Generation (`generate_embeddings`) | `NEEDS VERIFICATION` | Instantiates `SentenceTransformer("all-MiniLM-L6-v2")` at **module import time** (blocks imports/tests and lacks lazy loading or CUDA-to-CPU runtime fallback). |
| FAISS Indexing (`create_faiss_index`) | `NEEDS VERIFICATION` | Builds `IndexFlatL2`; lacks guard for empty or 1D embedding arrays. |
| FAISS Retrieval (`search_similar_chunks`) | `BROKEN` | **Index `-1` bug:** When `index.ntotal < top_k`, FAISS returns `-1` indices; `chunks[-1]` silently duplicates the last chunk. Also drops `subsection` field referenced by `app.py`. |
| RAG Chat (`POST /ask-question`) | `PARTIALLY WORKING` | Retrieves chunks and calls Groq, but **ignores `chat_history`** during retrieval and prompt construction — follow-up questions fail. |
| LLM Integration (`backend/ai/llm.py`) | `BROKEN` | **Import-time crash** if `GROQ_API_KEY` is unset (`OpenAI(api_key=None)` raises `OpenAIError` at import); no timeouts, no `max_tokens`, no context truncation, no retry/fallback abstraction. |
| Session Management (CRUD + Expiry) | `PARTIALLY WORKING` | UUID validation, path containment check, metadata/chunks/FAISS/history persistence work on local disk, but **global `active_session_id`** breaks session isolation and original uploaded PDF is deleted instead of persisted. |
| Document Summary (`/generate-summary`) | `PARTIALLY WORKING` | Chunk selection, Groq generation, caching, copy & `.txt` export exist; lacks context token budget cap and error status codes. |
| Exam Notes (`/generate-exam-notes`) | `PARTIALLY WORKING` | Structured JSON prompt, cache, and UI sections exist; lacks `response_format` JSON enforcement, schema normalization, and export/download button. |
| Beginner Mode (`/generate-beginner-mode`) | `PARTIALLY WORKING` | Backend JSON guide generation and frontend sections exist, but UI **silently hides API errors** by rendering fake fallback data, lacks `"← Document Workspace"` return button, and lacks export/download. |
| Session Switching & Refresh Restoration | `BROKEN` | `restoreStudySession()` is defined in `app.js` but never called; switching sessions while on Chat/Summary/Exam/Beginner view does not refresh the active workspace panel. |
| Export & Download Functionality | `PARTIALLY WORKING` | Only Summary has client-side `.txt` download; Exam Notes, Beginner Mode, and `/notes` Export PDF (`pdf_export.py`) are unimplemented. |
| Resume Analyzer (`/resume`, `/upload-resume-pdf`, `resume_matcher.py`) | `NOT IMPLEMENTED` | Template shows hardcoded fake results (`82%`); Analyze button uses a 2.5s `setTimeout`; backend upload lacks validation and path traversal protection; `resume_matcher.py` is a stub. |
| Saved Notes (`/notes`, `notes.py`, `pdf_export.py`) | `NOT IMPLEMENTED` | Template shows hardcoded dummy cards; Export PDF button has no JS handler; `notes.py` and `pdf_export.py` are stubs. |
| Automated Test Suite | `NOT IMPLEMENTED` | Zero test files exist in the repository. |
| Environment & Production Config | `BROKEN` | No `.env.example`, no CORS, no logging, hardcoded relative paths (`"static"`, `"templates"`, `"uploads"`), no `/health` endpoint, local-only storage. |

---

## 3. Incomplete & Partially Implemented Features

1. **Conversation-Aware RAG:** `chat_history.json` is saved after every `/ask-question` turn (capped at 100 messages), but `load_chat_history(session_id)` is never called prior to retrieval or LLM generation. Follow-up questions ("explain that", "give an example of the second point") have no conversational context.
2. **Basic & High Chunking Modes:**
   - `basic_chunking` does not support configurable overlap despite specification and UI/backend descriptions.
   - `high_chunking` only splits on short lines (`len < 60`, `words <= 10`) with no semantic/paragraph boundary handling, no max chunk size, and no `subsection` support even though `app.py` line 1115 reads `chunk.get("subsection")`.
3. **Uploaded Document Persistence:** `upload_study_pdf` deletes `upload_path` (`os.remove(upload_path)`) after chunking, so the original PDF is not retained inside the session directory.
4. **Beginner Mode & Exam Notes Export:** Summary has `Copy Summary` and `Export Notes` (`.txt`), whereas Exam Notes and Beginner Mode have no export/download capability.
5. **Resume & Notes Modules:** `backend/ai/notes.py`, `backend/ai/pdf_export.py`, `backend/ai/resume_matcher.py`, and their corresponding routes/UI controls are placeholders/stubs.

---

## 4. Broken or Disconnected Functionality

1. **Import-Time Crash Without `GROQ_API_KEY` (`backend/ai/llm.py:17`):** Instantiating `OpenAI(api_key=os.getenv("GROQ_API_KEY"), ...)` at module scope immediately raises `openai.OpenAIError` during `import app` if `GROQ_API_KEY` (or `OPENAI_API_KEY`) is not set in the environment. This blocks testing, CI, and app inspection without live keys.
2. **Import-Time Model Download/Load (`backend/ai/rag.py:12`):** Instantiating `SentenceTransformer("all-MiniLM-L6-v2")` at module scope blocks fast test startup and prevents graceful GPU-to-CPU fallback during encoding.
3. **FAISS `-1` Index Bug (`backend/ai/rag.py:124-126`):** `faiss.IndexFlatL2.search(..., top_k=5)` pads `indices[0]` with `-1` whenever `index.ntotal < 5`. Indexing `chunks[-1]` returns duplicate copies of the final chunk for small PDFs.
4. **`medium_chunking` Bugs (`backend/ai/chunking/medium_chunker.py:42-57`):**
   - Empty string `""` emitted when the first paragraph exceeds `max_chunk_size`.
   - `overlap_sections=0` causes `current_chunk[-0:]` to copy all sections in `current_chunk`.
5. **Working-Directory Fragility (`backend/app.py:41-45, 607, 694`):** Mounting `"static"`, loading `"templates"`, and writing `"uploads"` use relative paths, failing if `uvicorn` is invoked from repository root (`uvicorn backend.app:app`) instead of `cd backend`.
6. **Frontend/Backend Disconnects (`backend/static/app.js`):**
   - **Session Switching:** Clicking another session while viewing AI Chat, Summary, Exam Notes, or Beginner Mode updates `studyDocumentState` and `chatHistory` in memory, but **does not re-render** the active workspace view (stale output from the previous session remains visible).
   - **Session Restoration on Reload:** `restoreStudySession()` is implemented (lines 451–496) but never called in `initializeStudyWorkspace()`.
   - **Beginner Mode Error Masking:** On API/network failure, `renderBeginnerWorkspace` silently renders generic placeholder text (`getFallbackBeginnerGuide()`) instead of displaying an error state, and omits the `"← Document Workspace"` return button.
   - **Non-JSON / HTTP Error Handling:** Frontend calls `await response.json()` unconditionally without checking `response.ok` or content-type, causing uncaught `SyntaxError` on 500 responses.
   - **Unnecessary Background Requests:** `initializeStudyWorkspace()` executes `fetch("/sessions")` on `/`, `/resume`, and `/notes` pages because `base.html` loads `app.js` globally.

---

## 5. Missing, Unused, and Incompatible Dependencies

Inspecting `backend/requirements.txt` against actual imports reveals:

| Package | Status in `requirements.txt` | Actual Usage |
|---|---|---|
| `openai` | **MISSING** | Imported in `backend/ai/llm.py` (`from openai import OpenAI`). |
| `torch` | **MISSING** | Imported in `backend/ai/rag.py` (`import torch`). |
| `numpy` | **MISSING** | Imported in `backend/ai/rag.py` (`import numpy as np`). |
| `pypdf` | **DUPLICATED** (listed twice) | Used in `backend/ai/rag.py`. |
| `faiss-cpu` | **DUPLICATED** (listed twice) | Used in `backend/app.py` and `backend/ai/rag.py`. |
| `flask` | **UNUSED** | Not imported anywhere. |
| `langchain` | **UNUSED** | Not imported anywhere. |
| `langchain-community` | **UNUSED** | Not imported anywhere. |
| `reportlab` | Unused unless `pdf_export.py` is implemented | Currently unused (`pdf_export.py` is a stub). |
| `pytest` / `httpx` | Missing dev/test dependency | Needed for FastAPI `TestClient` and unit/integration tests. |

Additionally, `backend/requirements.txt` has no version pins and no root `requirements.txt` (contradicting `README.md`).

---

## 6. Deprecated Libraries & APIs

1. **`@app.on_event("startup")` (`backend/app.py:598`):** Deprecated in FastAPI >= 0.93 in favor of `lifespan` async context manager.
2. **README vs Code Mismatch:** `README.md` references `PyMuPDF (fitz)` and `uvicorn main:app --reload`, whereas the codebase uses `pypdf` and `backend/app.py`.
3. **Groq Model Check:** `llama-3.1-8b-instant` is used in `llm.py` (replacement for deprecated `llama3-8b-8192`); still needs verification against current Groq API availability and configurable override via `GROQ_MODEL`.

---

## 7. Potential Security Concerns

1. **Cross-User Session Leakage (`backend/app.py:47, 880, 940-965`):**
   - `active_session_id` is a process-wide global variable.
   - `GET /session-metadata` without `session_id` falls back to `active_session_id` or `get_latest_session_metadata()`, potentially exposing another user's document metadata/preview in a multi-user deployment.
   - `GET /sessions` lists all server sessions globally without user/client scoping.
2. **Path Traversal & Arbitrary File Upload (`backend/app.py:1478-1492`):**
   - `POST /upload-resume-pdf` writes directly to `f"uploads/{file.filename}"` with zero sanitization (`os.path.basename`), zero extension/magic-byte validation, and zero file-size limit.
3. **Stored / Reflected XSS via `innerHTML` (`backend/static/app.js:781, 812, 860, 1414`):**
   - `data.preview.replace(/\n/g, "<br>")`, `data.filename`, `data.error`, and `studyDocumentState.documentName` are interpolated directly into `innerHTML` without HTML escaping. Malicious PDF text or filenames containing `<img onerror=...>` or `<script>` could execute in the browser.
4. **Missing CORS Policy & Security Headers:** No `CORSMiddleware` configuration; if deployed with separate origins or proxies, requests may fail or default insecurely.
5. **Unvalidated JSON Request Bodies:** `/ask-question`, `/generate-summary`, `/generate-exam-notes`, `/generate-beginner-mode` call `await request.json()` without Pydantic schemas (malformed JSON raises unhandled 500 `JSONDecodeError`).
6. **File Content Validation:** `/upload-study-pdf` relies solely on `file.content_type == "application/pdf"`, which can be spoofed or omitted by clients; PDF magic header (`%PDF-`) is not verified.

---

## 8. Deployment Blockers

1. **No Environment Configuration / `.env.example`:** No documented env vars; app crashes on startup without `GROQ_API_KEY`.
2. **Ephemeral Local Filesystem Assumptions:** `SESSIONS_DIR` is hardcoded to `<repo>/database/sessions` and `uploads/` is relative. Containerized/PaaS hosts (Render, Railway, Fly.io, Cloud Run) wipe local disks on restart/redeploy unless pointed to a persistent volume via env var.
3. **Import-Time Heavy Initialization:** Loading `SentenceTransformer("all-MiniLM-L6-v2")` at import time slows cold starts and prevents health checks or tests from initializing cleanly if model download or GPU memory fails.
4. **No `/health` Endpoint or Structured Logging:** Deployment platforms cannot probe liveness/readiness; exceptions in LLM calls are silently swallowed (`except Exception as e:`) with zero logs.
5. **Memory & Cold-Start Footprint:** PyTorch + SentenceTransformers + FAISS require ~1–2 GB RAM; free 512 MB PaaS tiers will OOM unless sized appropriately or hosted on a suitable tier.
6. **Groq Context/Rate Limits:** Unbounded prompt lengths in Summary, Exam Notes, and Beginner Mode (up to 20 chunks with no character/token limit) risk hitting Groq TPM/payload limits on large PDFs.

---

## 9. Recommended Repair Sequence

1. **Phase 3 — Environment Inspection & Restoration (`pytorch_dl`):**
   - Inspect Python, PyTorch, CUDA/RTX 3050 availability, Sentence Transformers, FAISS, FastAPI, Uvicorn, PyPDF, and OpenAI SDK in `pytorch_dl`.
   - Resolve missing/incompatible packages without breaking GPU PyTorch; create clean pinned/reproducible `requirements.txt` (and root/backend alignment).
2. **Phase 4 — Backend Repairs:**
   - Add centralized environment config (`backend/config.py` or `settings`), structured logging, CORS, `/health`, and `lifespan` startup.
   - Refactor `llm.py`: lazy client init, timeout/retries, configurable model (`GROQ_MODEL`), context truncation, provider/fallback abstraction, JSON mode & validation.
   - Refactor `rag.py`: lazy singleton `get_embedding_model()` with GPU auto-detect + CPU runtime fallback, safe PDF extraction error handling, improved `clean_text`, fix FAISS `-1` index bug, return `subsection` and scores.
   - Repair chunkers: add configurable `overlap` to `basic_chunking`; fix empty-chunk and `overlap_sections=0` bugs in `medium_chunking`; upgrade `high_chunking` with heading-aware + size-bounded semantic/paragraph splitting.
   - Repair `app.py`: absolute paths, Pydantic request models, robust PDF upload validation (magic bytes, size, extension, cleanup on failure, original PDF persistence in session), remove global `active_session_id` cross-user leakage, **add conversation-aware RAG** (use `chat_history` for follow-up retrieval + prompt), secure `/upload-resume-pdf`, and add PDF/Markdown/text export support where needed.
3. **Phase 5 — Frontend Integration & Polish:**
   - Guard initialization to `/study` page, call `restoreStudySession()` safely, re-render active workspace when switching sessions, add `"← Document Workspace"` button to Beginner Mode, display honest error states instead of silent fake fallback, add export/download buttons for Exam Notes and Beginner Mode, sanitize DOM insertions (eliminate XSS in `innerHTML`), and improve upload/HTTP error handling.
4. **Phase 6 — Automated Testing:**
   - Build comprehensive `pytest` suite covering all 16 required test areas with mocked LLM responses, run it in `pytorch_dl`, and verify 100% pass.
5. **Phase 7 — Deployment Preparation:**
   - Create `.env.example`, configurable persistent storage path (`STORAGE_DIR` / `SESSIONS_DIR`), production start configuration, updated `README.md`, and `docs/DEPLOYMENT.md`.
