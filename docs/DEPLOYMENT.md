# CareerMind AI — Deployment Guide

This guide covers deploying **CareerMind AI** reliably in production using environment-based configuration and persistent storage for uploaded PDFs, chunks, FAISS vector indexes, and chat histories.

---

## 1. Architecture & Resource Requirements

- **Runtime:** Python 3.11+ with FastAPI & Uvicorn
- **ML / Vector Stack:** PyTorch, `sentence-transformers/all-MiniLM-L6-v2` (~90 MB model download on first run), `faiss-cpu`, `pypdf`
- **LLM Provider:** NVIDIA Hosted API (`nvidia/nemotron-3-ultra-550b-a55b` via OpenAI-compatible endpoint) or Groq API (`llama-3.1-8b-instant`)
- **Memory Recommendation:** **2 GB RAM minimum** (1 GB may OOM when loading PyTorch + SentenceTransformers + FAISS concurrently).
- **Disk Recommendation:** At least **2 GB** free disk for Python dependencies, HuggingFace model cache (`HF_HOME`), and persistent session storage.

### Practical & Affordable Hosting Options

Because CareerMind AI loads PyTorch + SentenceTransformers in memory and persists FAISS indexes on disk, ephemeral serverless functions (e.g., Vercel serverless) are **not suitable**. Recommended affordable options:

1. **Railway / Render (Web Service + Persistent Disk)** — Best low-ops choice:
   - Use a **2 GB RAM** instance (e.g., Render Standard / Starter-plus or Railway Hobby plan).
   - Attach a **Persistent Disk** mounted at `/var/data/careermind` so uploaded PDFs, `chunks.json`, `faiss.index`, and `chat_history.json` survive restarts/redeploys.
   - Set `HF_HOME=/var/data/careermind/hf_cache` so the `all-MiniLM-L6-v2` model doesn't re-download on every restart.
2. **Fly.io (`shared-cpu-2x`, 2 GB RAM + Fly Volume)** — Low cost, predictable billing, native persistent volume at `/data`.
3. **Single VPS (Ubuntu 22.04/24.04 on Hetzner, DigitalOcean, or AWS Lightsail, 2 GB RAM)** — Lowest monthly cost (~$4–$6/mo) with systemd + Nginx reverse proxy.

---

## 2. Required Environment Variables

Create `.env` (or configure secrets in your hosting provider's dashboard) from [`.env.example`](../.env.example):

| Variable | Required | Production Example | Description |
|---|---|---|---|
| `APP_ENV` | Yes | `production` | Sets production defaults (`SESSION_EXPIRY_HOURS=24`, stricter CORS). |
| `AI_PROVIDER` | Yes | `nvidia` | Active shared AI provider adapter (`nvidia` or `groq`). |
| `AI_MODEL` | No | `nvidia/nemotron-3-ultra-550b-a55b` | Default model ID passed to the active AI provider. |
| `AI_FALLBACK_MODEL` | No | `` | Optional fallback model for providers that support it. |
| `AI_TIMEOUT_SECONDS` | No | `120` | Request timeout in seconds for LLM calls. |
| `AI_MAX_TOKENS` | No | `4096` | Default max output tokens per LLM completion. |
| `NVIDIA_API_KEY` | Yes* | `nvapi-...` | NVIDIA hosted API key when `AI_PROVIDER=nvidia` (never hardcode or commit). |
| `NVIDIA_BASE_URL` | No | `https://integrate.api.nvidia.com/v1` | NVIDIA OpenAI-compatible API base URL. |
| `NVIDIA_MODEL` | No | `nvidia/nemotron-3-ultra-550b-a55b` | Model ID for `NVIDIAProvider` (aligns with `AI_MODEL`). |
| `GROQ_API_KEY` | No | `gsk_...` | Groq API key when `AI_PROVIDER=groq` (never hardcode or commit). |
| `GROQ_MODEL` | No | `llama-3.1-8b-instant` | Legacy alias for `AI_MODEL` when using Groq. |
| `GROQ_FALLBACK_MODEL` | No | `llama-3.3-70b-versatile` | Legacy alias for `AI_FALLBACK_MODEL`. |
| `EMBEDDING_DEVICE` | No | `cpu` (or `auto`) | Use `cpu` on CPU-only servers, `auto` for GPU hosts. |
| `STORAGE_DIR` | Yes | `/var/data/careermind` | Root directory on mounted persistent volume (defaults to `./data`). |
| `SESSIONS_DIR` | No | `/var/data/careermind/sessions` | Overrides session directory (defaults to `$STORAGE_DIR/sessions`). |
| `UPLOADS_DIR` | No | `/var/data/careermind/uploads` | Temporary upload staging directory (defaults to `$STORAGE_DIR/uploads`). |
| `INDEXES_DIR` | No | `/var/data/careermind/indexes` | Index storage directory (defaults to `$STORAGE_DIR/indexes`). |
| `EXPORTS_DIR` | No | `/var/data/careermind/exports` | Generated PDF export directory (defaults to `$STORAGE_DIR/exports`). |
| `SESSION_EXPIRY_HOURS` | No | `24` | Auto-cleanup window for inactive sessions. |
| `MAX_PDF_SIZE_MB` | No | `20` | Maximum allowed PDF upload size. |
| `CORS_ORIGINS` | No | `https://your-domain.com` | Comma-separated allowed origins (leave empty if same-origin). |
| `LOG_LEVEL` | No | `INFO` | Logging verbosity (`INFO`, `WARNING`, `ERROR`). |

---

## 3. Installation & Build Commands

For CPU-only cloud servers (recommended to keep image small and avoid large CUDA downloads):

```bash
python -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
# Install CPU-only PyTorch first on CPU servers (optional, saves ~2 GB disk):
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

Pre-warm the SentenceTransformer model during build or container startup (optional, avoids first-request latency):

```bash
python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2')"
```

---

## 4. Start Commands

Run from the **repository root** (recommended):

```bash
uvicorn backend.app:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1
```

> **Important:** Keep `--workers 1` on 2 GB RAM instances so PyTorch + `all-MiniLM-L6-v2` is loaded once in memory rather than duplicated per worker. Also note that local filesystem session storage works cleanly with 1 worker; multi-instance horizontal scaling would require shared object/network storage and an external metadata/vector store.

Health check endpoint:

```
GET /health
```

Expected response:

```json
{
  "status": "ok",
  "environment": "production",
  "storage_backend": "filesystem",
  "embedding_device": "cpu",
  "llm_configured": true
}
```

---

## 5. Persistent Storage Verification

1. Mount your persistent volume (for example, `/var/data/careermind`).
2. Set `STORAGE_DIR=/var/data/careermind` and `SESSIONS_DIR=/var/data/careermind/sessions`.
3. Upload a PDF via `/study`, verify `/var/data/careermind/sessions/<uuid>/` contains `metadata.json`, `chunks.json`, `faiss.index`, and `source.pdf`.
4. Restart the service and verify the session still loads and answers follow-up questions.

---

## 6. Security Checklist

- `.env` is listed in `.gitignore` and never committed.
- `GROQ_API_KEY` is supplied strictly via environment variables.
- Uploaded PDFs are validated for `.pdf` extension, `%PDF-` signature, and `MAX_PDF_SIZE_MB` limit.
- Filenames are sanitized with `os.path.basename` and UUID prefixes.
- Session IDs are validated as UUIDs with path-containment checks (`is_safe_session_path`).
- `/session-metadata` requires an explicit `session_id` and does not fall back to another user's latest session.
- Internal exceptions and API keys are logged server-side and never returned in HTTP responses.

---

## 7. Troubleshooting

- **`AI service is currently unavailable` (503):** Verify `GROQ_API_KEY` is set and valid, and check server logs for rate-limit (`429`) or timeout details.
- **Out-of-Memory (OOM) on startup or first upload:** Increase server RAM to >= 2 GB and ensure `--workers 1` is used; install CPU-only `torch` on non-GPU hosts.
- **Sessions disappear after redeploy:** Ensure `STORAGE_DIR` / `SESSIONS_DIR` points to a mounted persistent volume rather than the container's ephemeral filesystem.
- **Windows `WinError 4551` loading `torch/lib/shm.dll`:** Windows Smart App Control / Application Control policy can block unsigned/cu130 PyTorch DLLs locally. Verify PyTorch imports cleanly in your target environment (`python -c "import torch; print(torch.cuda.is_available())"`).
