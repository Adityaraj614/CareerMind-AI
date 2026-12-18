# CareerMind AI — Frontend

The frontend is an independent top-level directory containing all Jinja2 HTML templates, stylesheets, vanilla JavaScript, and static assets.

## Structure

```text
frontend/
├── templates/
│   ├── base.html            # Shared HTML layout, navbar, and CSS/JS asset links
│   ├── index.html           # Landing page (/)
│   └── pages/
│       ├── study.html       # Study Workspace (/study)
│       ├── resume.html      # Resume Analyzer (/resume)
│       └── notes.html       # Saved Notes (/notes)
└── static/
    ├── css/
    │   └── style.css        # Application stylesheet
    ├── js/
    │   └── app.js           # Client-side state, session management, and API calls
    └── assets/              # Static images/icons
```

## Backend API Communication

FastAPI serves the HTML pages via `backend/api/pages.py` and mounts `frontend/static/` at `/static`.  
Client-side scripts in `frontend/static/js/app.js` communicate with backend REST endpoints using `fetch()`:

- **Study Assistant:** `/upload-study-pdf`, `/ask-question`, `/generate-summary`, `/generate-exam-notes`, `/generate-beginner-mode`, `/sessions`, `/sessions/{session_id}`, `/session-metadata`, `/session-cache/{cache_name}`, `/chat-history`, `/export-session/{kind}`
- **Resume Analyzer:** `/upload-resume-pdf`
- **Saved Notes:** `/api/notes/status`, `/api/notes/export-pdf`
