# CareerMind AI

**AI-Powered Document Learning & Career Workspace**

CareerMind AI is a FastAPI web application with cleanly separated top-level `frontend/`, `backend/`, and `data/` directories. It transforms uploaded PDFs into an interactive study workspace powered by Retrieval-Augmented Generation (RAG), FAISS semantic search, local Sentence-Transformer embeddings (`all-MiniLM-L6-v2`), and a provider-independent AI client (NVIDIA Nemotron 3 Ultra / Groq).

---

## Features

- **PDF Upload & Processing:** Validates PDF signature/size, extracts text with `pypdf`, cleans formatting, and persists session artifacts (`metadata.json`, `chunks.json`, `faiss.index`, `source.pdf`).
- **Three Chunking Modes:**
  - **Basic:** Fixed-size character chunking with configurable overlap.
  - **Medium:** Paragraph- and bullet-aware chunking with section overlap and oversized-paragraph splitting.
  - **High:** Heading- and subsection-aware semantic/topic-boundary chunking with metadata citations.
- **Conversation-Aware RAG Chat:** Combines FAISS top-K semantic retrieval with recent conversation history so follow-up questions retain both dialogue and document context.
- **Study Accelerators:** Generates cached **AI Summaries**, structured **Exam Notes** (topics, 3/5/long-mark questions, flashcards, checklist), and **Beginner Mode** guided explanations, with copy & `.txt`/`.pdf` export.
- **GPU Acceleration + CPU Fallback:** Lazily loads `SentenceTransformer` using NVIDIA CUDA when available and falls back reliably to CPU.
- **UUID Session Management:** Create, switch, reload, and delete isolated study sessions with automatic expiry cleanup.

---

## Project Structure

```text
ai-document-chatbot/
├── backend/
│   ├── app.py               # FastAPI entrypoint (middleware, error handlers, /static mount, router)
│   ├── api/                 # Central API router & Jinja2 HTML page routes + /health
│   ├── core/                # Environment Settings, logging & shared AI core (AIClient, providers, EmbeddingService)
│   ├── features/            # Isolated domain modules (study, resume, notes)
│   ├── shared/              # Reusable PDF processing, ReportLab export, file helpers, schemas, exceptions
│   └── tests/               # Organized core & feature pytest suite
├── frontend/
│   ├── templates/           # Jinja2 HTML templates (base.html, index.html, pages/*.html)
│   ├── static/              # Vanilla CSS (css/style.css), JS (js/app.js), and assets/
│   └── README.md            # Frontend structure & API communication notes
├── data/
│   ├── uploads/             # Upload staging directory
│   ├── sessions/            # Persisted UUID sessions, chunks, FAISS indexes & chat histories
│   ├── indexes/             # Index storage directory
│   └── exports/             # Generated PDF/text exports
├── docs/                    # Architecture, refactor plan, audit & deployment docs
├── .env.example
├── pytest.ini
├── requirements.txt
└── requirements-dev.txt
```

Frontend pages in `frontend/templates/` load CSS/JS from `/static/css/style.css` and `/static/js/app.js` and communicate with backend REST endpoints via `fetch()` while preserving all API contracts. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for full details.

---

## Local Setup

### 1. Environment & Dependencies

Using the `dl` Conda environment (or Python >= 3.10 venv):

```bash
conda activate dl
pip install -r requirements-dev.txt
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and set your `NVIDIA_API_KEY`:

```env
AI_PROVIDER=nvidia
AI_MODEL=nvidia/nemotron-3-ultra-550b-a55b
NVIDIA_API_KEY=your_nvidia_api_key_here
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_MODEL=nvidia/nemotron-3-ultra-550b-a55b
AI_TIMEOUT_SECONDS=120
AI_MAX_TOKENS=4096
```

### 3. Run Locally

From the **repository root**:

```bash
uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/study` in your browser.

### 4. Run Automated Tests

`pytest.ini` configures `pythonpath = backend` and `testpaths = backend/tests`:

```bash
pytest -v
```

---

## Current Module Status

- **Study Workspace (`/study`):** Fully implemented (PDF upload, 3 chunking modes, conversation-aware RAG chat, summary, exam notes, beginner mode, session management, `.txt`/`.pdf` export).
- **Resume Analyzer (`/resume`):** Validated PDF upload is implemented (`/upload-resume-pdf`); job-description matching (`features/resume/matcher.py`) remains an unimplemented placeholder.
- **Saved Notes (`/notes`):** Status endpoint (`/api/notes/status`) and ReportLab PDF export (`/api/notes/export-pdf`) are implemented; AI note generation (`features/notes/service.py`) and saved-notes UI integration remain unimplemented placeholders.

Related docs:
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Frontend/backend separation & modular architecture guide
- [`docs/ARCHITECTURE_REFACTOR_PLAN.md`](docs/ARCHITECTURE_REFACTOR_PLAN.md) — Refactoring plan & findings
- [`docs/PROJECT_AUDIT.md`](docs/PROJECT_AUDIT.md) — Repository audit report
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Production deployment guide
