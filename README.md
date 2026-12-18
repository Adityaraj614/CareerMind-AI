# CareerMind AI

**AI-Powered Document Learning & Study Workspace**

CareerMind AI transforms uploaded PDFs into an interactive study workspace powered by Retrieval-Augmented Generation (RAG), FAISS semantic search, local Sentence-Transformer embeddings (`all-MiniLM-L6-v2`), and Groq LLMs.

---

## Features

- **PDF Upload & Processing:** Validates PDF signature/size, extracts text with `pypdf`, cleans formatting, and persists session artifacts (`metadata.json`, `chunks.json`, `faiss.index`, `source.pdf`).
- **Three Chunking Modes:**
  - **Basic:** Fixed-size character chunking with configurable overlap.
  - **Medium:** Paragraph- and bullet-aware chunking with section overlap and oversized-paragraph splitting.
  - **High:** Heading- and subsection-aware semantic/topic-boundary chunking with metadata citations.
- **Conversation-Aware RAG Chat:** Combines FAISS top-K semantic retrieval with recent conversation history so follow-up questions retain both dialogue and document context.
- **Study Accelerators:** Generates cached **AI Summaries**, structured **Exam Notes** (topics, 3/5/long-mark questions, flashcards, checklist), and **Beginner Mode** guided explanations, with copy & text export.
- **GPU Acceleration + CPU Fallback:** Automatically uses NVIDIA CUDA when available and falls back reliably to CPU.
- **UUID Session Management:** Create, switch, reload, and delete isolated study sessions with automatic expiry cleanup.

---

## Architecture

```
PDF Upload -> pypdf Extraction -> Text Cleaning -> Chunking (Basic / Medium / High)
    -> SentenceTransformer (all-MiniLM-L6-v2, GPU/CPU)
    -> FAISS IndexFlatL2 + Local/Persistent Session Storage
    -> Conversation-Aware Retrieval -> Groq LLM (llama-3.1-8b-instant) -> Grounded Response + Citations
```

### Project Structure

```
ai-document-chatbot/
├── backend/
│   ├── app.py                 # FastAPI application, routes, session lifecycle
│   ├── config.py              # Environment-based configuration & logging
│   ├── requirements.txt       # Points to root requirements.txt
│   ├── ai/
│   │   ├── llm.py             # Groq provider, conversation-aware RAG & structured prompts
│   │   ├── rag.py             # PDF extraction, cleaning, embeddings (GPU/CPU), FAISS search
│   │   ├── pdf_export.py      # ReportLab PDF exporter
│   │   ├── notes.py           # Future notes workspace stub
│   │   ├── resume_matcher.py  # Future resume matcher stub
│   │   └── chunking/
│   │       ├── basic_chunker.py
│   │       ├── medium_chunker.py
│   │       └── high_chunker.py
│   ├── static/                # Frontend JS (app.js) and CSS (style.css)
│   └── templates/             # Jinja2 templates (index, study, resume, notes)
├── tests/                     # Automated pytest suite
├── docs/
│   ├── PROJECT_AUDIT.md       # Repository audit report
│   └── DEPLOYMENT.md          # Production deployment guide
├── .env.example               # Environment variable template
├── requirements.txt           # Runtime dependencies
└── requirements-dev.txt       # Runtime + test dependencies
```

---

## Local Setup

### 1. Environment & Dependencies

Using your Conda environment (or Python >= 3.10 venv):

```bash
conda activate dl   # or your Python environment
pip install -r requirements-dev.txt
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and set your `GROQ_API_KEY`:

```env
GROQ_API_KEY=your_groq_api_key_here
```

### 3. Run Locally

From the repository root:

```bash
uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/study` in your browser.

### 4. Run Automated Tests

```bash
pytest -v tests/
```

---

## Current Module Status

- **Study Workspace (`/study`):** Fully implemented (PDF upload, 3 chunking modes, conversation-aware RAG chat, summary, exam notes, beginner mode, session management, text export).
- **Resume Analyzer (`/resume`) & Saved Notes (`/notes`):** UI templates and upload security are present; backend AI matching (`resume_matcher.py`) and saved notes database (`notes.py`) remain future roadmap modules.

See [`docs/PROJECT_AUDIT.md`](docs/PROJECT_AUDIT.md) for the full audit and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for production hosting instructions.
