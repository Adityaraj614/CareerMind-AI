document.addEventListener("DOMContentLoaded", () => {

// =========================
// SELECTED MODE
// =========================

let selectedMode = "basic";
let activeWorkspace = "document";
let studyDocumentState = {
    documentName: "No document uploaded",
    preview: "Upload a PDF to begin reading your extracted document content.",
    insights: null,
    sessionId: null
};
const chatHistory = [];
let latestSummaryText = "";
let latestExamNotes = null;
let latestBeginnerGuide = null;
let isUploadingStudyPdf = false;
const activeWorkspaceRequests = {
    summary: null,
    exam: null,
    beginner: null
};
const SESSION_STORAGE_KEY = "careermind_session_id";
const NEW_CHAT_STORAGE_VALUE = "new_chat";

const hasValidSummaryText = summaryText =>
    Boolean(String(summaryText || "").trim());

const hasValidExamNotes = notes => {
    if (!notes || typeof notes !== "object") return false;
    const hasTopics = Array.isArray(notes.important_topics) && notes.important_topics.length > 0;
    const hasConcepts = Array.isArray(notes.key_concepts) && notes.key_concepts.length > 0;
    const pq = notes.practice_questions || {};
    const hasQuestions = ["three_mark", "five_mark", "long"].some(
        key => Array.isArray(pq[key]) && pq[key].length > 0
    );
    return hasTopics || (hasConcepts && hasQuestions);
};

const hasValidBeginnerGuide = guide => {
    if (!guide || typeof guide !== "object") return false;
    const paragraphs = guide.simplified_explanation?.paragraphs;
    const hasParagraphs = Array.isArray(paragraphs) && paragraphs.some(p => String(p || "").trim());
    const hasSteps = Array.isArray(guide.how_it_works) && guide.how_it_works.length > 0;
    const hasExamples = Array.isArray(guide.examples) && guide.examples.length > 0;
    return hasParagraphs && (hasSteps || hasExamples || (Array.isArray(guide.takeaways) && guide.takeaways.length > 0));
};

const escapeHtml = value =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const parseJsonSafely = async response => {
    const rawText = await response.text();
    if (!rawText) {
        return {};
    }
    try {
        return JSON.parse(rawText);
    } catch {
        return {
            error: response.ok
                ? "Unexpected response from server."
                : `Request failed with status ${response.status}.`
        };
    }
};

const getCachedStudyContent = async cacheName => {

    if (!studyDocumentState.sessionId) {

        return {
            exists: false
        };
    }

    const params =
        new URLSearchParams({
            session_id: studyDocumentState.sessionId
        });

    try {
        const response =
            await fetch(`/session-cache/${cacheName}?${params.toString()}`);

        const data = await parseJsonSafely(response);
        if (!response.ok || data.error) {
            return { exists: false };
        }
        return data;
    } catch (error) {
        console.error(error);
        return { exists: false };
    }
};

const loadSessionChatHistory = async sessionId => {

    if (!sessionId) return;

    try {

        const params =
            new URLSearchParams({
                session_id: sessionId
            });

        const response =
            await fetch(`/chat-history?${params.toString()}`);

        const data =
            await response.json();

        chatHistory.splice(
            0,
            chatHistory.length,
            ...(Array.isArray(data.history) ? data.history : [])
        );

    } catch (error) {

        console.error(error);
    }
};

const getChunkLabel = chunkCount =>
    `${chunkCount} ${chunkCount === 1 ? "chunk" : "chunks"}`;

const updateModeButtons = mode => {

    if (!mode) return;

    selectedMode = mode;

    modeButtons.forEach(button => {

        button.classList.toggle(
            "active-mode",
            button.dataset.mode === mode
        );
    });
};

const setModeButtonsLocked = locked => {

    modeButtons.forEach(button => {
        button.disabled = locked;
    });
};

const setStudyDocumentStateFromSession = ({
    session_id,
    filename,
    processing_mode,
    chunk_count,
    strategy,
    embedding_dimension,
    preview
}) => {

    studyDocumentState = {
        documentName: filename || "Uploaded document",
        preview:
            preview ||
            studyDocumentState.preview ||
            "Upload a PDF to begin reading your extracted document content.",
        insights: {
            mode: processing_mode,
            chunkCount: chunk_count,
            strategy,
            embeddingDimension: embedding_dimension
        },
        sessionId: session_id || null
    };

    updateActiveSessionBanner();
    updateModeButtons(processing_mode);
};

const restoreStudySidebarState = () => {

    const insights =
        studyDocumentState.insights;

    if (!studyDocumentState.sessionId || !insights) return;

    const chunkLabel =
        getChunkLabel(insights.chunkCount);

    const uploadBox =
        document.getElementById("studyUploadBox");

    if (uploadBox) {

        uploadBox.innerHTML = `
            <p class="upload-title">✓ ${escapeHtml(studyDocumentState.documentName)}</p>
            <p class="upload-subtext">
                ${escapeHtml(chunkLabel)} processed successfully
            </p>
        `;
    }

    const documentStatus =
        document.getElementById("documentStatus");

    if (documentStatus) {

        documentStatus.innerHTML = `
            <p>Document Ready</p>
            <span>
                ${chunkLabel} indexed
            </span>
        `;
    }
};

const updateActiveSessionBanner = () => {

    const activeSessionName =
        document.querySelector(".active-session-info strong");

    if (!activeSessionName) return;

    activeSessionName.textContent =
        studyDocumentState.documentName || "No document uploaded";
};

const setFeatureButtonsEnabled = enabled => {

    document
        .querySelectorAll(".feature-btn")
        .forEach(button => {
            button.disabled = !enabled;
        });
};

const resetStudySidebarState = () => {

    const uploadBox =
        document.getElementById("studyUploadBox");

    if (uploadBox) {

        uploadBox.innerHTML = `
            <p class="upload-title">Upload PDF</p>
            <p class="upload-subtext">Choose a study document</p>
        `;
    }

    const documentStatus =
        document.getElementById("documentStatus");

    if (documentStatus) {

        documentStatus.innerHTML = `
            <p>No document uploaded</p>
            <span>Upload a PDF to begin</span>
        `;
    }
};

const clearActiveSessionHighlight = () => {

    document
        .querySelectorAll(".session-btn")
        .forEach(button => {
            button.classList.remove("active-session");
        });
};

const updateActiveSessionHighlight = () => {

    document
        .querySelectorAll(".session-btn")
        .forEach(button => {
            button.classList.toggle(
                "active-session",
                button.dataset.sessionId === studyDocumentState.sessionId
            );
        });
};

const formatSessionDate = value => {

    if (!value) return "";

    const date =
        new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const renderRecentSessions = sessions => {

    const list =
        document.getElementById("recentSessionsList");

    if (!list) return;

    list.replaceChildren();

    if (!Array.isArray(sessions) || sessions.length === 0) {

        const empty =
            document.createElement("p");

        empty.className = "recent-session-empty";
        empty.textContent = "No recent sessions";

        list.appendChild(empty);
        return;
    }

    sessions.forEach(session => {

        const item =
            document.createElement("div");

        item.className = "recent-session-item";

        const button =
            document.createElement("button");

        button.className = "session-btn";
        button.type = "button";
        button.dataset.sessionId = session.session_id || "";

        const title =
            document.createElement("span");

        title.className = "session-title";
        title.textContent =
            session.filename || "Untitled document";

        const meta =
            document.createElement("small");

        meta.className = "session-meta";
        meta.textContent = [
            session.processing_mode
                ? session.processing_mode.toUpperCase()
                : "",
            formatSessionDate(session.created_at)
        ].filter(Boolean).join(" · ");

        button.append(title, meta);

        const deleteButton =
            document.createElement("button");

        deleteButton.className = "session-delete-btn";
        deleteButton.type = "button";
        deleteButton.dataset.sessionId = session.session_id || "";
        deleteButton.setAttribute(
            "aria-label",
            `Delete ${session.filename || "session"}`
        );
        deleteButton.innerHTML = `
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="M6 6l1 14h10l1-14" />
                <path d="M10 11v5" />
                <path d="M14 11v5" />
            </svg>
        `;

        item.append(button, deleteButton);
        list.appendChild(item);
    });

    updateActiveSessionHighlight();
};

const updateRecentSessionEmptyState = () => {

    const list =
        document.getElementById("recentSessionsList");

    if (!list || list.querySelector(".recent-session-item")) return;

    const empty =
        document.createElement("p");

    empty.className = "recent-session-empty";
    empty.textContent = "No recent sessions";

    list.replaceChildren(empty);
};

const showDeleteSessionConfirmation = () =>
    new Promise(resolve => {

        const existingDialog =
            document.querySelector(".session-delete-confirmation");

        if (existingDialog) {
            existingDialog.remove();
        }

        const overlay =
            document.createElement("div");

        overlay.className = "session-delete-confirmation";

        const dialog =
            document.createElement("div");

        dialog.className = "session-delete-dialog";

        const message =
            document.createElement("p");

        message.textContent = "Delete this session?";

        const actions =
            document.createElement("div");

        actions.className = "session-delete-actions";

        const deleteButton =
            document.createElement("button");

        deleteButton.className = "session-delete-confirm";
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";

        const cancelButton =
            document.createElement("button");

        cancelButton.className = "session-delete-cancel";
        cancelButton.type = "button";
        cancelButton.textContent = "Cancel";

        const close = confirmed => {
            overlay.remove();
            resolve(confirmed);
        };

        deleteButton.addEventListener("click", () => close(true));
        cancelButton.addEventListener("click", () => close(false));
        overlay.addEventListener("click", event => {
            if (event.target === overlay) {
                close(false);
            }
        });

        actions.append(deleteButton, cancelButton);
        dialog.append(message, actions);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        cancelButton.focus();
    });

const loadRecentSessions = async () => {

    try {

        const response =
            await fetch("/sessions");

        const data =
            await response.json();

        renderRecentSessions(data.sessions || []);

    } catch (error) {

        console.error(error);
    }
};

const loadGeneratedWorkspaceCachesForActiveSession = async () => {

    latestSummaryText = "";
    latestExamNotes = null;
    latestBeginnerGuide = null;

    if (!studyDocumentState.sessionId) return;

    try {

        const [summaryData, examData, beginnerData] =
            await Promise.all([
                getCachedStudyContent("summary"),
                getCachedStudyContent("exam_notes"),
                getCachedStudyContent("beginner_mode")
            ]);

        latestSummaryText =
            summaryData.exists && hasValidSummaryText(summaryData.summary)
                ? summaryData.summary
                : "";

        latestExamNotes =
            examData.exists && hasValidExamNotes(examData.notes)
                ? examData.notes
                : null;

        latestBeginnerGuide =
            beginnerData.exists && hasValidBeginnerGuide(beginnerData.guide)
                ? beginnerData.guide
                : null;

    } catch (error) {

        latestSummaryText = "";
        latestExamNotes = null;
        latestBeginnerGuide = null;
        console.error(error);
    }
};

const restoreStudySession = async () => {

    try {

        const storedSessionId =
            localStorage.getItem(SESSION_STORAGE_KEY);

        if (!storedSessionId || storedSessionId === NEW_CHAT_STORAGE_VALUE) return;

        const params =
            new URLSearchParams({
                session_id: storedSessionId
            });

        const response =
            await fetch(`/session-metadata?${params.toString()}`);

        const data =
            await parseJsonSafely(response);

        if (!response.ok || !data.exists || !data.metadata) {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            return;
        }

        setStudyDocumentStateFromSession(data.metadata);
        localStorage.setItem(
            SESSION_STORAGE_KEY,
            studyDocumentState.sessionId
        );
        await loadGeneratedWorkspaceCachesForActiveSession();
        await loadSessionChatHistory(studyDocumentState.sessionId);
        restoreStudySidebarState();
        setFeatureButtonsEnabled(true);
        setModeButtonsLocked(true);
        updateActiveSessionHighlight();

    } catch (error) {

        console.error(error);
    }
};

const resetStudyWorkspaceForNewChat = () => {

    localStorage.removeItem(SESSION_STORAGE_KEY);

    studyDocumentState = {
        documentName: "No document uploaded",
        preview: "Upload a PDF to begin reading your extracted document content.",
        insights: null,
        sessionId: null
    };

    latestSummaryText = "";
    latestExamNotes = null;
    latestBeginnerGuide = null;
    selectedMode = "basic";

    modeButtons.forEach(button => {

        button.classList.toggle(
            "active-mode",
            button.dataset.mode === "basic"
        );
    });

    setModeButtonsLocked(false);
    resetChatWorkspaceForNewSession();
    resetStudySidebarState();
    clearActiveSessionHighlight();
    setFeatureButtonsEnabled(false);

    if (studyFileInput) {
        studyFileInput.value = "";
    }

    renderDocumentWorkspace();
};

const resetStudyWorkspaceAfterDeletedSession = () => {

    localStorage.removeItem(SESSION_STORAGE_KEY);

    studyDocumentState = {
        documentName: "No document uploaded",
        preview: "Upload a PDF to begin reading your extracted document content.",
        insights: null,
        sessionId: null
    };

    latestSummaryText = "";
    latestExamNotes = null;
    latestBeginnerGuide = null;
    selectedMode = "basic";

    modeButtons.forEach(button => {

        button.classList.toggle(
            "active-mode",
            button.dataset.mode === "basic"
        );
    });

    setModeButtonsLocked(false);
    resetChatWorkspaceForNewSession();
    resetStudySidebarState();
    clearActiveSessionHighlight();
    setFeatureButtonsEnabled(false);

    if (studyFileInput) {
        studyFileInput.value = "";
    }

    renderDocumentWorkspace();
};

const renderActiveWorkspace = async () => {
    if (activeWorkspace === "chat") {
        renderChatWorkspace();
        return;
    }
    if (activeWorkspace === "summary") {
        await renderSummaryWorkspace();
        return;
    }
    if (activeWorkspace === "exam") {
        await renderExamWorkspace();
        return;
    }
    if (activeWorkspace === "beginner") {
        await renderBeginnerWorkspace();
        return;
    }
    renderDocumentWorkspace();
};

const loadStudySession = async sessionId => {

    if (!sessionId) return;

    try {

        const params =
            new URLSearchParams({
                session_id: sessionId
            });

        const response =
            await fetch(`/session-metadata?${params.toString()}`);

        const data =
            await parseJsonSafely(response);

        if (!response.ok || !data.exists || !data.metadata) return;

        setStudyDocumentStateFromSession(data.metadata);
        updateActiveSessionBanner();
        updateActiveSessionHighlight();

        localStorage.setItem(
            SESSION_STORAGE_KEY,
            studyDocumentState.sessionId
        );
        await loadGeneratedWorkspaceCachesForActiveSession();
        await loadSessionChatHistory(studyDocumentState.sessionId);
        restoreStudySidebarState();
        setFeatureButtonsEnabled(true);
        setModeButtonsLocked(true);
        updateActiveSessionHighlight();
        await renderActiveWorkspace();

    } catch (error) {

        console.error(error);
    }
};

const deleteStudySession = async deleteButton => {

    const sessionId =
        deleteButton.dataset.sessionId;

    if (!sessionId) return;

    const confirmed =
        await showDeleteSessionConfirmation();

    if (!confirmed) return;

    try {

        const response =
            await fetch(`/sessions/${encodeURIComponent(sessionId)}`, {
                method: "DELETE"
            });

        const data =
            await response.json();

        if (!response.ok || data.error) {
            throw new Error(data.error || "Unable to delete session");
        }

        const wasActiveSession =
            sessionId === studyDocumentState.sessionId;

        deleteButton
            .closest(".recent-session-item")
            ?.remove();

        updateRecentSessionEmptyState();

        if (wasActiveSession) {
            resetStudyWorkspaceAfterDeletedSession();
        } else {
            updateActiveSessionHighlight();
        }

    } catch (error) {

        console.error(error);
    }
};

// Mode Buttons

const modeButtons = document.querySelectorAll(".mode-btn");

modeButtons.forEach(button => {

    button.addEventListener("click", () => {

        // Remove active class

        modeButtons.forEach(btn => {
            btn.classList.remove("active-mode");
        });

        // Add active class

        button.classList.add("active-mode");

        // Save selected mode

        selectedMode = button.dataset.mode;

        console.log("Selected Mode:", selectedMode);

    });

});

document.addEventListener("click", event => {

    const newChatButton =
        event.target.closest("#newChatButton");

    if (!newChatButton) return;

    resetStudyWorkspaceForNewChat();
});

document.addEventListener("click", event => {

    const deleteButton =
        event.target.closest(".session-delete-btn");

    if (!deleteButton) return;

    event.preventDefault();
    event.stopPropagation();

    deleteStudySession(deleteButton);
});

document.addEventListener("click", event => {

    const sessionButton =
        event.target.closest(".session-btn");

    if (!sessionButton) return;

    const sessionTitle =
        sessionButton.querySelector(".session-title");

    studyDocumentState = {
        ...studyDocumentState,
        documentName:
            sessionTitle?.textContent ||
            studyDocumentState.documentName,
        sessionId: sessionButton.dataset.sessionId || null
    };

    updateActiveSessionBanner();
    updateActiveSessionHighlight();
    loadStudySession(sessionButton.dataset.sessionId);
});
// ====================
// STUDY PDF UPLOAD
// =========================

const studyUploadBox = document.getElementById("studyUploadBox");
const studyFileInput = document.getElementById("studyFileInput");

if (studyUploadBox) {

    studyUploadBox.addEventListener("click", () => {
        if (isUploadingStudyPdf) return;
        studyFileInput.click();
    });

    studyFileInput.addEventListener("change", async () => {

        const file = studyFileInput.files[0];

        if (!file || isUploadingStudyPdf) return;

        isUploadingStudyPdf = true;

        // Loading State

        studyUploadBox.innerHTML = `
            <p class="upload-title">Uploading PDF...</p>
            <p class="upload-subtext">Processing document</p>
        `;

        // Form Data

        const formData = new FormData();

        formData.append("file", file);

        // Send retrieval mode to backend

        formData.append("mode", selectedMode);

        try {

            const response = await fetch("/upload-study-pdf", {
                method: "POST",
                body: formData
            });

            const data = await parseJsonSafely(response);

            if (!response.ok || data.error) {

                studyUploadBox.innerHTML = `
                    <p class="upload-title">Upload Failed</p>
                    <p class="upload-subtext">${escapeHtml(data.error || "Unable to process PDF")}</p>
                `;

                return;
            }

            setStudyDocumentStateFromSession({
                session_id: data.session_id,
                filename: data.filename,
                processing_mode: data.mode,
                chunk_count: data.chunk_count,
                strategy: data.strategy,
                embedding_dimension:
                    data.embedding_dimension,
                preview: data.preview || ""
            });

            localStorage.setItem(
                SESSION_STORAGE_KEY,
                data.session_id
            );
            resetChatWorkspaceForNewSession();
            latestSummaryText = "";
            latestExamNotes = null;
            latestBeginnerGuide = null;
            setFeatureButtonsEnabled(true);
            setModeButtonsLocked(true);
            await loadRecentSessions();
            updateActiveSessionHighlight();

            // Update Upload Box

            studyUploadBox.innerHTML = `
                <p class="upload-title">✓ ${escapeHtml(data.filename)}</p>
                <p class="upload-subtext">
                    ${data.chunk_count} ${data.chunk_count === 1 ? "chunk" : "chunks"} processed successfully
                </p>
            `;

            const documentStatus =
                document.getElementById("documentStatus");

            if (documentStatus) {

                documentStatus.innerHTML = `
                    <p>Document Ready</p>
                    <span>
                        ${data.chunk_count} ${data.chunk_count === 1 ? "chunk" : "chunks"} indexed
                    </span>
                `;
            }

            // =========================
            // HIDE DEMO CONVERSATION
            // =========================

            const demoConversation =
                document.getElementById("demoConversation");

            if (demoConversation) {

                demoConversation.style.display = "none";

            }

            renderDocumentWorkspace();

        } catch (error) {

            studyUploadBox.innerHTML = `
                <p class="upload-title">Upload Failed</p>
                <p class="upload-subtext">Please try again</p>
            `;

            console.error(error);
        } finally {
            isUploadingStudyPdf = false;
        }

    });
}

// =========================
// RESUME PDF UPLOAD
// =========================

const resumeUploadBox = document.getElementById("resumeUploadBox");
const resumeFileInput = document.getElementById("resumeFileInput");

if (resumeUploadBox) {

    resumeUploadBox.addEventListener("click", () => {
        resumeFileInput.click();
    });

    resumeFileInput.addEventListener("change", async () => {

        const file = resumeFileInput.files[0];

        if (!file) return;

        // Loading State

        resumeUploadBox.innerHTML = `
            <p class="upload-title">Uploading Resume...</p>
            <p class="upload-subtext">Parsing document</p>
        `;

        // Form Data

        const formData = new FormData();

        formData.append("file", file);

        try {

            const response = await fetch("/upload-resume-pdf", {
                method: "POST",
                body: formData
            });

            const data = await parseJsonSafely(response);

            if (!response.ok || data.error) {
                resumeUploadBox.innerHTML = `
                    <p class="upload-title">Upload Failed</p>
                    <p class="upload-subtext">${escapeHtml(data.error || "Please try again")}</p>
                `;
                return;
            }

            resumeUploadBox.innerHTML = `
                <p class="upload-title">✓ ${escapeHtml(data.filename)}</p>
                <p class="upload-subtext">Resume uploaded successfully</p>
            `;

        } catch (error) {

            resumeUploadBox.innerHTML = `
                <p class="upload-title">Upload Failed</p>
                <p class="upload-subtext">Please try again</p>
            `;

            console.error(error);
        }

    });
}

// =========================
// ANALYZE BUTTON
// =========================

const analyzeBtn = document.querySelector(".analyze-btn");

if (analyzeBtn) {

    analyzeBtn.addEventListener("click", () => {

        analyzeBtn.innerText = "Analyzing...";

        analyzeBtn.disabled = true;

        setTimeout(() => {

            analyzeBtn.innerText = "Analysis Complete";

        }, 2500);
    });
}

// =========================
// STUDY AI RENDERING
// =========================

const createWorkspaceCard = ({
    title,
    content,
    className = "ai-message workspace-card"
} = {}) => {

    const card =
        document.createElement("div");

    card.className = className;

    if (title) {

        const heading =
            document.createElement("h3");

        heading.textContent = title;

        card.appendChild(heading);
    }

    if (content) {

        appendMarkdownContent(card, content);
    }

    return card;
};

const splitMarkdownTableRow = rowLine => {
    let trimmed = String(rowLine || "").trim();
    if (trimmed.startsWith("|")) {
        trimmed = trimmed.slice(1);
    }
    if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) {
        trimmed = trimmed.slice(0, -1);
    }

    const cells = [];
    let current = "";
    for (let i = 0; i < trimmed.length; i += 1) {
        const ch = trimmed[i];
        if (ch === "\\" && i + 1 < trimmed.length && trimmed[i + 1] === "|") {
            current += "|";
            i += 1;
        } else if (ch === "|") {
            cells.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
};

const isMarkdownTableSeparator = line => {
    const trimmed = String(line || "").trim();
    if (!trimmed.includes("-") || !trimmed.includes("|")) return false;
    const cells = splitMarkdownTableRow(trimmed);
    return cells.length > 0 && cells.every(cell => /^:?-{2,}:?$/.test(cell));
};

const getMarkdownTableAlignments = separatorLine =>
    splitMarkdownTableRow(separatorLine).map(cell => {
        const left = cell.startsWith(":");
        const right = cell.endsWith(":");
        if (left && right) return "center";
        if (right) return "right";
        return "left";
    });

const formatMathDisplayText = expression =>
    String(expression || "")
        .replace(/\\times\b/g, "×")
        .replace(/\\cdot\b/g, "·")
        .replace(/\\div\b/g, "÷")
        .replace(/\\pm\b/g, "±")
        .replace(/\\leq\b/g, "≤")
        .replace(/\\geq\b/g, "≥")
        .replace(/\\neq\b/g, "≠")
        .replace(/\\approx\b/g, "≈")
        .replace(/\\rightarrow\b|\\to\b/g, "→")
        .replace(/\\leftarrow\b/g, "←")
        .replace(/\\Rightarrow\b/g, "⇒")
        .replace(/\\infty\b/g, "∞")
        .replace(/\\sum\b/g, "∑")
        .replace(/\\prod\b/g, "∏")
        .replace(/\\sqrt\s*\{([^{}]+)\}/g, "√($1)")
        .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1) / ($2)")
        .replace(/\\alpha\b/g, "α")
        .replace(/\\beta\b/g, "β")
        .replace(/\\gamma\b/g, "γ")
        .replace(/\\delta\b/g, "δ")
        .replace(/\\theta\b/g, "θ")
        .replace(/\\lambda\b/g, "λ")
        .replace(/\\mu\b/g, "μ")
        .replace(/\\sigma\b/g, "σ")
        .replace(/\\pi\b/g, "π")
        .trim();

const appendInlineMarkdown = (element, text) => {

    const pattern =
        /(`[^`\n]+`|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|(?<!\w)_[^_\n]+_(?!\w)|\\\([^)\n]+\\\)|\$(?!\d+(?:[.,]\d+)?(?:\s|$))[^$\n]+\$)/g;

    const input = String(text || "");
    let lastIndex = 0;
    let match = pattern.exec(input);

    while (match) {
        if (match.index > lastIndex) {
            element.appendChild(
                document.createTextNode(input.slice(lastIndex, match.index))
            );
        }

        const token = match[0];

        if (token.startsWith("`") && token.endsWith("`")) {
            const code = document.createElement("code");
            code.textContent = token.slice(1, -1);
            element.appendChild(code);
        } else if (token.startsWith("***") && token.endsWith("***")) {
            const strong = document.createElement("strong");
            const em = document.createElement("em");
            em.textContent = token.slice(3, -3);
            strong.appendChild(em);
            element.appendChild(strong);
        } else if (
            (token.startsWith("**") && token.endsWith("**")) ||
            (token.startsWith("__") && token.endsWith("__"))
        ) {
            const strong = document.createElement("strong");
            appendInlineMarkdown(strong, token.slice(2, -2));
            element.appendChild(strong);
        } else if (
            (token.startsWith("*") && token.endsWith("*")) ||
            (token.startsWith("_") && token.endsWith("_"))
        ) {
            const em = document.createElement("em");
            appendInlineMarkdown(em, token.slice(1, -1));
            element.appendChild(em);
        } else if (token.startsWith("\\(") && token.endsWith("\\)")) {
            const math = document.createElement("span");
            math.className = "math-inline";
            math.textContent = formatMathDisplayText(token.slice(2, -2));
            element.appendChild(math);
        } else if (token.startsWith("$") && token.endsWith("$")) {
            const math = document.createElement("span");
            math.className = "math-inline";
            math.textContent = formatMathDisplayText(token.slice(1, -1));
            element.appendChild(math);
        } else {
            element.appendChild(document.createTextNode(token));
        }

        lastIndex = pattern.lastIndex;
        match = pattern.exec(input);
    }

    if (lastIndex < input.length) {
        element.appendChild(
            document.createTextNode(input.slice(lastIndex))
        );
    }
};

const isMarkdownBlockStart = (lines, idx) => {
    const trimmed = String(lines[idx] || "").trim();
    if (!trimmed) return true;
    if (trimmed.startsWith("```")) return true;
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) return true;
    if (/^(#{1,6})\s+(.+)$/.test(trimmed)) return true;
    if (/^(?:[-*_])(?:\s*\1){2,}$/.test(trimmed)) return true;
    if (trimmed.startsWith(">")) return true;
    if (/^[-*+]\s+(.+)$/.test(trimmed)) return true;
    if (/^\d+[.)]\s+(.+)$/.test(trimmed)) return true;
    if (
        trimmed.includes("|") &&
        idx + 1 < lines.length &&
        isMarkdownTableSeparator(lines[idx + 1])
    ) {
        return true;
    }
    return false;
};

const appendMarkdownContent = (element, markdown) => {

    const lines =
        String(markdown || "")
            .replace(/\r\n/g, "\n")
            .split("\n");

    let index = 0;

    const appendParagraph = paragraphLines => {

        if (paragraphLines.length === 0) return;

        const paragraph =
            document.createElement("p");

        appendInlineMarkdown(
            paragraph,
            paragraphLines.join(" ")
        );

        element.appendChild(paragraph);
    };

    while (index < lines.length) {

        const line =
            lines[index];

        const trimmed =
            line.trim();

        if (!trimmed) {

            index += 1;

            continue;
        }

        if (trimmed.startsWith("```")) {

            const language =
                trimmed.slice(3).trim();

            const codeLines = [];

            index += 1;

            while (
                index < lines.length &&
                !lines[index].trim().startsWith("```")
            ) {

                codeLines.push(lines[index]);

                index += 1;
            }

            if (index < lines.length) {

                index += 1;
            }

            const pre =
                document.createElement("pre");

            const code =
                document.createElement("code");

            if (language) {

                code.dataset.language = language;
            }

            code.textContent =
                codeLines.join("\n");

            pre.appendChild(code);

            element.appendChild(pre);

            continue;
        }

        if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
            const isBracket = trimmed.startsWith("\\[");
            const closeToken = isBracket ? "\\]" : "$$";
            const mathLines = [];

            if (trimmed.length > 2 && trimmed.endsWith(closeToken)) {
                mathLines.push(trimmed.slice(2, -2).trim());
                index += 1;
            } else {
                const firstRemainder = trimmed.slice(2).trim();
                if (firstRemainder) mathLines.push(firstRemainder);
                index += 1;
                while (index < lines.length) {
                    const currentTrimmed = lines[index].trim();
                    if (currentTrimmed.endsWith(closeToken)) {
                        const closingBody = currentTrimmed.slice(0, -2).trim();
                        if (closingBody) mathLines.push(closingBody);
                        index += 1;
                        break;
                    }
                    mathLines.push(lines[index]);
                    index += 1;
                }
            }

            const mathBlock = document.createElement("div");
            mathBlock.className = "math-block";
            mathBlock.textContent = formatMathDisplayText(mathLines.join(" "));
            element.appendChild(mathBlock);
            continue;
        }

        const headingMatch =
            trimmed.match(/^(#{1,6})\s+(.+)$/);

        if (headingMatch) {

            const heading =
                document.createElement(
                    `h${headingMatch[1].length}`
                );

            appendInlineMarkdown(
                heading,
                headingMatch[2]
            );

            element.appendChild(heading);

            index += 1;

            continue;
        }

        if (/^(?:[-*_])(?:\s*\1){2,}$/.test(trimmed)) {
            const hr = document.createElement("hr");
            hr.className = "markdown-divider";
            element.appendChild(hr);
            index += 1;
            continue;
        }

        if (
            trimmed.includes("|") &&
            index + 1 < lines.length &&
            isMarkdownTableSeparator(lines[index + 1])
        ) {
            const headerCells = splitMarkdownTableRow(trimmed);
            const alignments = getMarkdownTableAlignments(lines[index + 1]);
            index += 2;

            const bodyRows = [];
            while (index < lines.length) {
                const rowTrimmed = lines[index].trim();
                if (!rowTrimmed || !rowTrimmed.includes("|")) {
                    break;
                }
                if (isMarkdownBlockStart(lines, index) && !rowTrimmed.startsWith("|")) {
                    break;
                }
                bodyRows.push(splitMarkdownTableRow(rowTrimmed));
                index += 1;
            }

            const tableWrap = document.createElement("div");
            tableWrap.className = "markdown-table-wrap";

            const table = document.createElement("table");
            table.className = "markdown-table";

            const thead = document.createElement("thead");
            const headerRowEl = document.createElement("tr");
            headerCells.forEach((cellText, colIdx) => {
                const th = document.createElement("th");
                if (alignments[colIdx]) {
                    th.style.textAlign = alignments[colIdx];
                }
                appendInlineMarkdown(th, cellText);
                headerRowEl.appendChild(th);
            });
            thead.appendChild(headerRowEl);
            table.appendChild(thead);

            if (bodyRows.length > 0) {
                const tbody = document.createElement("tbody");
                bodyRows.forEach(rowCells => {
                    const rowEl = document.createElement("tr");
                    for (let colIdx = 0; colIdx < headerCells.length; colIdx += 1) {
                        const td = document.createElement("td");
                        if (alignments[colIdx]) {
                            td.style.textAlign = alignments[colIdx];
                        }
                        appendInlineMarkdown(td, rowCells[colIdx] || "");
                        rowEl.appendChild(td);
                    }
                    tbody.appendChild(rowEl);
                });
                table.appendChild(tbody);
            }

            tableWrap.appendChild(table);
            element.appendChild(tableWrap);
            continue;
        }

        if (trimmed.startsWith(">")) {

            const quoteLines = [];

            while (
                index < lines.length &&
                lines[index].trim().startsWith(">")
            ) {

                quoteLines.push(
                    lines[index]
                        .trim()
                        .replace(/^>\s?/, "")
                );

                index += 1;
            }

            const blockquote =
                document.createElement("blockquote");

            appendInlineMarkdown(
                blockquote,
                quoteLines.join(" ")
            );

            element.appendChild(blockquote);

            continue;
        }

        const unorderedMatch =
            trimmed.match(/^[-*+]\s+(.+)$/);

        const orderedMatch =
            trimmed.match(/^\d+[.)]\s+(.+)$/);

        if (unorderedMatch || orderedMatch) {

            const isOrdered =
                Boolean(orderedMatch);

            const list =
                document.createElement(
                    isOrdered ? "ol" : "ul"
                );

            while (index < lines.length) {

                const itemLine =
                    lines[index].trim();

                const itemMatch =
                    isOrdered
                        ? itemLine.match(/^\d+[.)]\s+(.+)$/)
                        : itemLine.match(/^[-*+]\s+(.+)$/);

                if (!itemMatch) break;

                const item =
                    document.createElement("li");

                appendInlineMarkdown(
                    item,
                    itemMatch[1]
                );

                list.appendChild(item);

                index += 1;
            }

            element.appendChild(list);

            continue;
        }

        const paragraphLines = [];

        while (index < lines.length) {

            const paragraphLine =
                lines[index].trim();

            if (isMarkdownBlockStart(lines, index)) {

                break;
            }

            paragraphLines.push(paragraphLine);

            index += 1;
        }

        appendParagraph(paragraphLines);
    }
};

const getWorkspaceArea = () =>
    document.querySelector(".workspace-area");

const setActiveFeatureButton = workspace => {

    const featureButtons =
        document.querySelectorAll(".feature-btn");

    featureButtons.forEach(button => {

        button.classList.toggle(
            "active-feature",
            button.dataset.workspace === workspace &&
                workspace !== "document"
        );
    });
};

const createWorkspaceShell = ({
    label,
    title,
    description,
    modeClass = ""
}) => {

    const workspaceArea =
        getWorkspaceArea();

    if (!workspaceArea) return null;

    workspaceArea.className =
        `workspace-area selected-workspace ${modeClass}`.trim();

    workspaceArea.replaceChildren();

    const header =
        document.createElement("section");

    header.className = "workspace-header";

    const labelElement =
        document.createElement("p");

    labelElement.className = "workspace-label";
    labelElement.textContent = label;

    const heading =
        document.createElement("h1");

    heading.textContent = title;

    const subtitle =
        document.createElement("p");

    subtitle.textContent = description;

    header.append(labelElement, heading, subtitle);
    workspaceArea.appendChild(header);

    return workspaceArea;
};

const renderDocumentWorkspace = () => {

    activeWorkspace = "document";
    setActiveFeatureButton("document");

    const workspaceArea =
        createWorkspaceShell({
            label: "Document Workspace",
            title: "Read, reason, and study from one focused space.",
            description:
                "Your document preview and processing context stay organized here while the sidebar remains available for actions."
        });

    if (!workspaceArea) return;

    const activeSessionInfo = document.createElement("div");

    activeSessionInfo.className = "active-session-info";

    activeSessionInfo.innerHTML = `
        <span>ACTIVE SESSION</span>
        <strong>${escapeHtml(studyDocumentState.documentName)}</strong>
    `;

    workspaceArea.appendChild(activeSessionInfo);

    const content =
        document.createElement("section");

    content.className = "workspace-content";

    const previewArticle =
        document.createElement("article");

    previewArticle.className = "document-preview";
    previewArticle.id = "documentPreviewCard";

    const previewLabel =
        document.createElement("p");

    previewLabel.className = "workspace-section-label";
    previewLabel.textContent = "Document Preview";

    const previewHeading =
        document.createElement("h2");

    previewHeading.textContent = "Extracted Document Preview";

    const previewContent =
        document.createElement("div");

    previewContent.id = "documentPreview";
    previewContent.className = "preview-content";
    previewContent.textContent =
        studyDocumentState.preview ||
        "Upload a PDF to begin reading your extracted document content.";

    previewArticle.append(
        previewLabel,
        previewHeading,
        previewContent
    );

    const insightsSection =
        document.createElement("section");

    insightsSection.className = "processing-insights";
    insightsSection.id = "processingInsights";

    const insightsLabel =
        document.createElement("p");

    insightsLabel.className = "workspace-section-label";
    insightsLabel.textContent = "Processing Insights";

    insightsSection.appendChild(insightsLabel);

    const grid =
        document.createElement("div");

    grid.className = "insight-grid";

    const insights =
        studyDocumentState.insights;

    [
        ["Mode", insights ? String(insights.mode).toUpperCase() : "Awaiting Processing"],
        ["Chunks", insights ? insights.chunkCount : "-"],
        ["Strategy", insights ? insights.strategy : "-"],
        ["Embeddings", insights ? `${insights.embeddingDimension} dimensions` : "Pending"]
    ].forEach(([label, value]) => {

        const item =
            document.createElement("div");

        item.className = "insight-item";

        const itemLabel =
            document.createElement("span");

        itemLabel.textContent = label;

        const itemValue =
            document.createElement("strong");

        itemValue.textContent = value;

        item.append(itemLabel, itemValue);
        grid.appendChild(item);
    });

    insightsSection.appendChild(grid);
    content.append(previewArticle, insightsSection);
    workspaceArea.appendChild(content);
};

const renderChatEmptyState = container => {

    const emptyState =
        document.createElement("div");

    emptyState.className = "chat-empty-state";
    emptyState.id = "chatEmptyState";

    emptyState.innerHTML = `
        <p class="workspace-section-label">AI Chat</p>
        <h2>Start a document conversation.</h2>
        <p>Ask focused questions, turn dense sections into explanations, or prepare revision material from your uploaded PDF.</p>
        <div class="suggested-prompts">
            <button type="button">Summarize this chapter</button>
            <button type="button">Explain this topic simply</button>
            <button type="button">Generate exam questions</button>
            <button type="button">What are the key concepts?</button>
        </div>
    `;

    container.appendChild(emptyState);
};

const hideWorkspacePlaceholder = () => {

    removeWorkspaceNode("chatEmptyState");
};

const resetChatWorkspaceForNewSession = () => {

    chatHistory.splice(0, chatHistory.length);

    const questionInput =
        document.getElementById("questionInput");

    if (questionInput) {

        questionInput.value = "";
    }

    const chatMessages =
        document.getElementById("chatMessages");

    if (chatMessages) {

        chatMessages.replaceChildren();
        renderChatEmptyState(chatMessages);
    }
};

const renderChatWorkspace = () => {

    activeWorkspace = "chat";
    setActiveFeatureButton("chat");

    const workspaceArea =
        createWorkspaceShell({
            label: "AI Workspace",
            title: "AI Chat",
            description:
                "Ask questions about uploaded material.",
            modeClass: "chat-workspace-mode"
        });

    if (!workspaceArea) return;

    const returnButton =
        document.createElement("button");

    returnButton.className = "workspace-return-btn";
    returnButton.type = "button";
    returnButton.id = "returnToDocumentWorkspace";
    returnButton.textContent = "Document Workspace";

    const header =
        workspaceArea.querySelector(".workspace-header");

    if (header) {

        header.appendChild(returnButton);
    }

    const chatShell =
        document.createElement("section");

    chatShell.className = "chat-workspace-shell";

    const chatMessages =
        document.createElement("div");

    chatMessages.className = "chat-messages";
    chatMessages.id = "chatMessages";

    if (chatHistory.length === 0) {

        renderChatEmptyState(chatMessages);
    }

    const inputBar =
        document.createElement("form");

    inputBar.className = "chat-input-bar";
    inputBar.id = "chatInputBar";

    inputBar.innerHTML = `
        <input
            type="text"
            id="questionInput"
            placeholder="Ask anything about the uploaded document..."
            autocomplete="off"
        >
        <button type="button" id="askButton">Ask AI</button>
    `;

    chatShell.append(chatMessages, inputBar);
    workspaceArea.appendChild(chatShell);

    if (chatHistory.length > 0) {

        chatHistory.forEach(message => {

            renderChatMessage({
                ...message,
                persist: false
            });
        });

        scrollWorkspaceToBottom(chatMessages);
    }
};

const renderSimpleWorkspace = ({
    workspace,
    label,
    title,
    description,
    contentId,
    modeClass = "",
    includeReturnButton = false,
    renderContent
}) => {

    activeWorkspace = workspace;
    setActiveFeatureButton(workspace);

    const workspaceArea =
        createWorkspaceShell({
            label,
            title,
            description,
            modeClass
        });

    if (!workspaceArea) return;

    if (includeReturnButton) {
        const returnButton =
            document.createElement("button");

        returnButton.className = "workspace-return-btn";
        returnButton.type = "button";
        returnButton.id = "returnToDocumentWorkspace";
        returnButton.textContent = "← Document Workspace";

        const header =
            workspaceArea.querySelector(".workspace-header");

        if (header) {
            header.appendChild(returnButton);
        }
    }

    const content =
        document.createElement("section");

    content.className = "workspace-content generated-workspace-content";
    content.id = contentId;

    workspaceArea.appendChild(content);

    if (typeof renderContent === "function") {

        renderContent();
    }
};

const getInMemoryWorkspaceData = workspaceKey => {
    if (workspaceKey === "summary") {
        return hasValidSummaryText(latestSummaryText) ? { summary: latestSummaryText } : null;
    }
    if (workspaceKey === "exam") {
        return hasValidExamNotes(latestExamNotes) ? { notes: latestExamNotes } : null;
    }
    if (workspaceKey === "beginner") {
        return hasValidBeginnerGuide(latestBeginnerGuide) ? { guide: latestBeginnerGuide } : null;
    }
    return null;
};

const runWorkspaceGeneration = async ({
    workspaceKey,
    cacheName,
    endpoint,
    sessionId,
    validatePayload,
    fallbackError
}) => {
    const existingData = getInMemoryWorkspaceData(workspaceKey);
    if (existingData && validatePayload(existingData)) {
        return existingData;
    }

    const existingFlight = activeWorkspaceRequests[workspaceKey];
    if (existingFlight && existingFlight.sessionId === sessionId) {
        return existingFlight.promise;
    }

    const requestPromise = (async () => {
        const cachedData = await getCachedStudyContent(cacheName);
        if (cachedData.exists && validatePayload(cachedData)) {
            return cachedData;
        }

        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                session_id: sessionId
            })
        });

        const data = await parseJsonSafely(response);
        if (!response.ok || data.error) {
            throw new Error(data.error || fallbackError);
        }
        if (!validatePayload(data)) {
            throw new Error(fallbackError);
        }
        return data;
    })();

    activeWorkspaceRequests[workspaceKey] = {
        sessionId,
        promise: requestPromise
    };

    try {
        return await requestPromise;
    } finally {
        if (activeWorkspaceRequests[workspaceKey]?.promise === requestPromise) {
            activeWorkspaceRequests[workspaceKey] = null;
        }
    }
};

const renderSummaryWorkspace = async () => {

    activeWorkspace = "summary";
    setActiveFeatureButton("summary");

    const workspaceArea =
        createWorkspaceShell({
            label: "Summary Workspace",
            title: "AI Summary",
            description:
                "Generated semantic overview of uploaded material.",
            modeClass: "summary-workspace-mode"
        });

    if (!workspaceArea) return;

    const returnButton =
        document.createElement("button");

    returnButton.className = "workspace-return-btn";
    returnButton.type = "button";
    returnButton.id = "returnToDocumentWorkspace";
    returnButton.textContent = "← Document Workspace";

    const header =
        workspaceArea.querySelector(".workspace-header");

    if (header) {

        header.appendChild(returnButton);
    }

    const content =
        document.createElement("section");

    content.className = "workspace-content summary-workspace-content";
    content.id = "summaryContent";

    workspaceArea.appendChild(content);

    const summaryContent =
        document.getElementById("summaryContent");

    if (!summaryContent) return;

    const requestSessionId = studyDocumentState.sessionId;
    if (!requestSessionId) {
        renderErrorState(
            summaryContent,
            "Please upload or select a document session before generating a summary.",
            "No active document"
        );
        return;
    }

    const cachedMemory = getInMemoryWorkspaceData("summary");
    if (cachedMemory) {
        renderSummary(cachedMemory.summary);
        return;
    }

    const loadingState =
        renderSummaryLoadingState(summaryContent);

    try {

        const data = await runWorkspaceGeneration({
            workspaceKey: "summary",
            cacheName: "summary",
            endpoint: "/generate-summary",
            sessionId: requestSessionId,
            validatePayload: payload => hasValidSummaryText(payload?.summary),
            fallbackError: "Unable to generate summary."
        });

        if (activeWorkspace !== "summary" || studyDocumentState.sessionId !== requestSessionId) {
            return;
        }

        if (loadingState) {
            loadingState.remove();
        }

        latestSummaryText = data.summary || "";
        renderSummary(latestSummaryText);

    } catch (error) {

        if (loadingState) {
            loadingState.remove();
        }
        removeWorkspaceNode("summaryLoadingState");

        if (activeWorkspace !== "summary" || studyDocumentState.sessionId !== requestSessionId) {
            return;
        }

        renderErrorState(
            summaryContent,
            error?.message || "Failed to generate summary.",
            "Summary unavailable"
        );

        console.error(error);
    }
};

const renderExamWorkspace = async () => {

    renderSimpleWorkspace({
        workspace: "exam",
        label: "AI Workspace",
        title: "Exam Notes",
        description:
            "Organize high-priority revision material for study sessions.",
        contentId: "examContent",
        modeClass: "exam-workspace-mode",
        includeReturnButton: true
    });

    const examContent =
        document.getElementById("examContent");

    if (!examContent) return;

    renderExamSnapshot(examContent);

    const requestSessionId = studyDocumentState.sessionId;
    if (!requestSessionId) {
        renderExamErrorState(
            examContent,
            "Please upload or select a document session before generating exam notes."
        );
        return;
    }

    const cachedMemory = getInMemoryWorkspaceData("exam");
    if (cachedMemory) {
        renderExamNotes(cachedMemory.notes);
        return;
    }

    const loadingState =
        renderExamLoadingState(examContent);

    try {

        const data = await runWorkspaceGeneration({
            workspaceKey: "exam",
            cacheName: "exam_notes",
            endpoint: "/generate-exam-notes",
            sessionId: requestSessionId,
            validatePayload: payload => hasValidExamNotes(payload?.notes),
            fallbackError: "Unable to generate exam notes."
        });

        if (activeWorkspace !== "exam" || studyDocumentState.sessionId !== requestSessionId) {
            return;
        }

        if (loadingState) {
            loadingState.remove();
        }

        latestExamNotes = data.notes;
        renderExamNotes(data.notes);

    } catch (error) {

        if (loadingState) {
            loadingState.remove();
        }
        removeWorkspaceNode("examLoadingState");

        if (activeWorkspace !== "exam" || studyDocumentState.sessionId !== requestSessionId) {
            return;
        }

        renderExamErrorState(
            examContent,
            error?.message || "Failed to generate exam notes."
        );

        console.error(error);
    }
};

const renderBeginnerWorkspace = async () => {

    renderSimpleWorkspace({
        workspace: "beginner",
        label: "AI Workspace",
        title: "Beginner Mode",
        description:
            "Convert complex document ideas into simpler explanations.",
        contentId: "beginnerContent",
        modeClass: "beginner-workspace-mode",
        includeReturnButton: true
    });

    const beginnerContent =
        document.getElementById("beginnerContent");

    if (!beginnerContent) return;

    const requestSessionId = studyDocumentState.sessionId;
    if (!requestSessionId) {
        renderErrorState(
            beginnerContent,
            "Please upload or select a document session before opening Beginner Mode.",
            "No active document"
        );
        return;
    }

    const cachedMemory = getInMemoryWorkspaceData("beginner");
    if (cachedMemory) {
        renderBeginnerContent(cachedMemory.guide);
        return;
    }

    const loadingState =
        renderBeginnerLoadingState(beginnerContent);

    try {

        const data = await runWorkspaceGeneration({
            workspaceKey: "beginner",
            cacheName: "beginner_mode",
            endpoint: "/generate-beginner-mode",
            sessionId: requestSessionId,
            validatePayload: payload => hasValidBeginnerGuide(payload?.guide),
            fallbackError: "Unable to generate beginner guide."
        });

        if (activeWorkspace !== "beginner" || studyDocumentState.sessionId !== requestSessionId) {
            return;
        }

        if (loadingState) {
            loadingState.remove();
        }

        latestBeginnerGuide = data.guide;
        renderBeginnerContent(data.guide);

    } catch (error) {

        if (loadingState) {
            loadingState.remove();
        }
        removeWorkspaceNode("beginnerLoadingState");

        if (activeWorkspace !== "beginner" || studyDocumentState.sessionId !== requestSessionId) {
            return;
        }

        renderErrorState(
            beginnerContent,
            error?.message || "Failed to generate beginner guide.",
            "Beginner guide unavailable"
        );

        console.error(error);
    }
};

document.addEventListener("click", event => {

    const featureButton =
        event.target.closest(".feature-btn");

    if (!featureButton) return;

    const workspace =
        featureButton.dataset.workspace;

    console.log("Feature clicked:", workspace);

    if (workspace === "chat") {

        console.log("Rendering AI Chat");

        renderChatWorkspace();
        return;
    }

    if (workspace === "summary") {

        renderSummaryWorkspace();
        return;
    }

    if (workspace === "exam") {

        renderExamWorkspace();
        return;
    }

    if (workspace === "beginner") {

        renderBeginnerWorkspace();
    }
});

document.addEventListener("click", event => {

    const returnButton =
        event.target.closest("#returnToDocumentWorkspace");

    if (!returnButton) return;

    renderDocumentWorkspace();
});

const copyTextWithFeedback = async (button, text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return;
    try {
        await navigator.clipboard.writeText(trimmed);
        const originalText = button.textContent;
        button.textContent = "Copied";
        window.setTimeout(() => {
            button.textContent = originalText;
        }, 1600);
    } catch (error) {
        console.error(error);
    }
};

const downloadTextFile = (filename, content) => {
    const text = String(content || "").trim();
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
};

const formatExamNotesAsText = notes => {
    if (!notes) return "";
    const lines = [`Exam Notes: ${studyDocumentState.documentName || "Study Material"}`, ""];
    (notes.important_topics || []).forEach((topic, idx) => {
        lines.push(`${idx + 1}. ${topic.title || "Topic"}`);
        if (topic.explanation) lines.push(`   ${topic.explanation}`);
        (topic.points || []).forEach(p => lines.push(`   - ${p}`));
        if (topic.example) lines.push(`   Example: ${topic.example}`);
        lines.push("");
    });
    const pq = notes.practice_questions || {};
    [["3-Mark Questions", pq.three_mark], ["5-Mark Questions", pq.five_mark], ["Long Questions", pq.long]]
        .forEach(([label, items]) => {
            if (Array.isArray(items) && items.length) {
                lines.push(label);
                items.forEach(q => lines.push(`- ${q}`));
                lines.push("");
            }
        });
    if (Array.isArray(notes.key_concepts) && notes.key_concepts.length) {
        lines.push("Key Concepts");
        notes.key_concepts.forEach(c => lines.push(`- ${c.term || ""}: ${c.definition || ""}`));
    }
    return lines.join("\n").trim();
};

const formatBeginnerGuideAsText = guide => {
    if (!guide) return "";
    const lines = [`Beginner Guide: ${guide.topic || studyDocumentState.documentName || "Study Material"}`, ""];
    const expl = guide.simplified_explanation || {};
    lines.push(expl.title || "Simplified Explanation");
    (expl.paragraphs || []).forEach(p => lines.push(p, ""));
    if (expl.analogy) lines.push(`Analogy: ${expl.analogy}`, "");
    lines.push("How It Works");
    (guide.how_it_works || []).forEach((step, idx) => {
        lines.push(`${step.label || `Step ${idx + 1}`}: ${step.title || ""} - ${step.description || ""}`);
    });
    lines.push("", "Examples");
    (guide.examples || []).forEach(ex => lines.push(`- ${ex.title || ""}: ${ex.description || ""}`));
    lines.push("", "Quick Takeaways");
    (guide.takeaways || []).forEach(t => lines.push(`- ${t}`));
    lines.push("", "What You Learned");
    (guide.learned || []).forEach(l => lines.push(`✓ ${l}`));
    return lines.join("\n").trim();
};

document.addEventListener("click", async event => {

    const actionButton =
        event.target.closest("[data-summary-action]");

    if (!actionButton) return;

    const action =
        actionButton.dataset.summaryAction;

    if (action === "beginner") {

        renderBeginnerWorkspace();
        return;
    }

    if (action === "copy") {

        await copySummaryToClipboard(actionButton);
        return;
    }

    if (action === "export") {

        exportSummaryNotes();
        return;
    }

    if (action === "copy-exam") {
        await copyTextWithFeedback(actionButton, formatExamNotesAsText(latestExamNotes));
        return;
    }

    if (action === "export-exam") {
        const safeName = (studyDocumentState.documentName || "exam-notes")
            .replace(/\.[^/.]+$/, "")
            .replace(/[^a-z0-9-_]+/gi, "-")
            .replace(/^-+|-+$/g, "")
            .toLowerCase() || "exam-notes";
        downloadTextFile(`${safeName}-exam-notes.txt`, formatExamNotesAsText(latestExamNotes));
        return;
    }

    if (action === "copy-beginner") {
        await copyTextWithFeedback(actionButton, formatBeginnerGuideAsText(latestBeginnerGuide));
        return;
    }

    if (action === "export-beginner") {
        const safeName = (studyDocumentState.documentName || "beginner-guide")
            .replace(/\.[^/.]+$/, "")
            .replace(/[^a-z0-9-_]+/gi, "-")
            .replace(/^-+|-+$/g, "")
            .toLowerCase() || "beginner-guide";
        downloadTextFile(`${safeName}-beginner-guide.txt`, formatBeginnerGuideAsText(latestBeginnerGuide));
    }
});

document.addEventListener("click", event => {

    const promptButton =
        event.target.closest(".suggested-prompts button");

    if (!promptButton) return;

    const questionInput =
        document.getElementById("questionInput");

    if (!questionInput) return;

    questionInput.value =
        promptButton.textContent.trim();

    questionInput.focus();
});


const scrollWorkspaceToBottom = container => {

    if (!container) return;

    const scrollContainer =
        container.closest(".workspace-area") ||
        container;

    requestAnimationFrame(() => {

        scrollContainer.scrollTop =
            scrollContainer.scrollHeight;
    });
};

const removeWorkspaceNode = id => {

    const node =
        document.getElementById(id);

    if (node) {

        node.remove();
    }
};

const renderLoadingState = (
    container,
    id,
    messages
) => {

    if (!container) return null;

    removeWorkspaceNode(id);

    const loadingCard =
        createWorkspaceCard({
            className:
                "ai-message workspace-card loading-state"
        });

    loadingCard.id = id;

    messages.forEach(message => {

        const paragraph =
            document.createElement("p");

        paragraph.textContent = message;

        loadingCard.appendChild(paragraph);
    });

    container.appendChild(loadingCard);

    scrollWorkspaceToBottom(container);

    return loadingCard;
};

const renderErrorState = (
    container,
    message,
    title = "Something went wrong"
) => {

    if (!container) return null;

    const errorCard =
        createWorkspaceCard({
            title,
            content: message,
            className:
                "ai-message workspace-card error-state"
        });

    container.appendChild(errorCard);

    scrollWorkspaceToBottom(container);

    return errorCard;
};

const renderSummaryLoadingState = container => {

    if (!container) return null;

    removeWorkspaceNode("summaryLoadingState");

    const loadingCard =
        document.createElement("section");

    loadingCard.className = "summary-meta-card summary-loading-card";
    loadingCard.id = "summaryLoadingState";

    const title =
        document.createElement("h2");

    title.textContent = "Preparing summary";

    const details =
        document.createElement("div");

    details.className = "summary-meta-list";

    [
        "Reading document context...",
        "Composing semantic summary..."
    ].forEach(message => {

        const item =
            document.createElement("span");

        item.textContent = message;

        details.appendChild(item);
    });

    loadingCard.append(title, details);
    container.appendChild(loadingCard);

    return loadingCard;
};

const renderChatMessage = ({
    role,
    content,
    sources = [],
    persist = true
}) => {

    const chatMessages =
        document.getElementById("chatMessages");

    if (!chatMessages) return null;

    hideWorkspacePlaceholder();

    if (persist) {

        chatHistory.push({
            role,
            content,
            sources
        });
    }

    if (role === "user") {

        const userMessage =
            document.createElement("div");

        userMessage.className = "user-message";

        userMessage.textContent = content;

        chatMessages.appendChild(userMessage);

        scrollWorkspaceToBottom(chatMessages);

        return userMessage;
    }

    const aiMessage =
        createWorkspaceCard({
            content,
            className:
                "ai-message workspace-card"
        });

    if (sources.length > 0) {

        aiMessage.appendChild(
            renderSourceCitations(sources)
        );
    }

    chatMessages.appendChild(aiMessage);

    scrollWorkspaceToBottom(chatMessages);

    return aiMessage;
};

const appendCitationField = (
    citationBody,
    label,
    value
) => {

    if (!value) return;

    const field =
        document.createElement("div");

    field.className = "citation-field";

    const fieldLabel =
        document.createElement("span");

    fieldLabel.className = "citation-label";

    fieldLabel.textContent = label;

    const fieldValue =
        document.createElement("span");

    fieldValue.className = "citation-value";

    fieldValue.textContent = value;

    field.appendChild(fieldLabel);
    field.appendChild(fieldValue);

    citationBody.appendChild(field);
};

const renderCitationCard = source => {

    const details =
        document.createElement("details");

    details.className = "citation-card";

    const summary =
        document.createElement("summary");

    summary.className = "citation-summary";

    const title =
        document.createElement("span");

    title.className = "citation-card-title";

    title.textContent =
        source.document || "Source document";

    const meta =
        document.createElement("span");

    meta.className = "citation-card-meta";

    meta.textContent =
        source.section || source.chunk || "Relevant passage";

    summary.appendChild(title);
    summary.appendChild(meta);

    if (source.preview) {

        const preview =
            document.createElement("span");

        preview.className = "citation-preview";

        const compactPreview =
            source.preview.length > 120
                ? `${source.preview.slice(0, 120)}...`
                : source.preview;

        preview.textContent = compactPreview;

        summary.appendChild(preview);
    }

    const body =
        document.createElement("div");

    body.className = "citation-body";

    appendCitationField(
        body,
        "Document",
        source.document
    );

    appendCitationField(
        body,
        "Section",
        source.section
    );

    appendCitationField(
        body,
        "Chunk",
        source.chunk
    );

    appendCitationField(
        body,
        "Preview",
        source.preview
    );

    details.appendChild(summary);
    details.appendChild(body);

    return details;
};

const renderSourceCitations = sources => {

    const sourceBlock =
        document.createElement("div");

    sourceBlock.className = "source-block";

    const sourceTitle =
        document.createElement("div");

    sourceTitle.className = "source-title";

    sourceTitle.textContent = "Retrieved From";

    sourceBlock.appendChild(sourceTitle);

    sources.forEach(source => {

        sourceBlock.appendChild(
            renderCitationCard(source)
        );
    });

    return sourceBlock;
};

const renderSummary = summaryText => {

    const summaryContent =
        document.getElementById("summaryContent");

    if (!summaryContent) return;

    if (!hasValidSummaryText(summaryText)) {
        summaryContent.replaceChildren();
        renderErrorState(
            summaryContent,
            "Summary content was empty. Please try regenerating the summary.",
            "Summary unavailable"
        );
        return;
    }

    summaryContent.replaceChildren();

    const insights =
        studyDocumentState.insights;

    const metadataCard =
        document.createElement("section");

    metadataCard.className = "summary-meta-card";

    const documentName =
        document.createElement("h2");

    documentName.textContent =
        studyDocumentState.documentName ||
        "No document uploaded";

    const metadataList =
        document.createElement("div");

    metadataList.className = "summary-meta-list";

    [
        insights
            ? `${insights.chunkCount} ${insights.chunkCount === 1 ? "chunk" : "chunks"} processed`
            : "No chunks processed",
        `Mode: ${formatStudyMode(insights ? insights.mode : selectedMode)}`
    ].forEach(item => {

        const metadataItem =
            document.createElement("span");

        metadataItem.textContent = item;

        metadataList.appendChild(metadataItem);
    });

    metadataCard.append(documentName, metadataList);

    const semanticSection =
        document.createElement("article");

    semanticSection.className = "summary-article";

    const semanticLabel =
        document.createElement("p");

    semanticLabel.className = "workspace-section-label";
    semanticLabel.textContent = "Semantic Summary";

    const articleBody =
        document.createElement("div");

    articleBody.className = "summary-article-body";

    appendMarkdownContent(
        articleBody,
        summaryText || "Summary unavailable."
    );

    semanticSection.append(
        semanticLabel,
        articleBody
    );

    const quickInsights =
        buildSummaryQuickInsights(summaryText);

    const actionArea =
        buildSummaryActions();

    summaryContent.append(
        metadataCard,
        semanticSection,
        quickInsights,
        actionArea
    );

    const workspaceArea =
        getWorkspaceArea();

    if (workspaceArea) {

        workspaceArea.scrollTop = 0;
    }
};

const formatStudyMode = mode => {

    if (!mode) return "Basic";

    const normalized =
        String(mode).toLowerCase();

    return normalized.charAt(0).toUpperCase() +
        normalized.slice(1);
};

const estimateReadingTime = text => {

    const words =
        String(text || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean).length;

    if (words === 0) return "Pending";

    return `${Math.max(1, Math.ceil(words / 180))} min${words > 180 ? "s" : ""}`;
};

const inferDifficulty = mode => {

    const normalized =
        String(mode || selectedMode)
            .toLowerCase();

    if (normalized === "high") return "Advanced";

    if (normalized === "medium") return "Intermediate";

    return "Beginner";
};

const inferSummaryTopic = summaryText => {

    const headingMatch =
        String(summaryText || "")
            .match(/^#{1,3}\s+(.+)$/m);

    if (headingMatch) {

        return headingMatch[1].replace(/[:.]+$/, "");
    }

    const documentName =
        studyDocumentState.documentName;

    if (
        documentName &&
        documentName !== "No document uploaded"
    ) {

        return documentName.replace(/\.[^/.]+$/, "");
    }

    return "Study Material";
};

const inferKeyConcepts = summaryText => {

    const stopWords =
        new Set([
            "about",
            "after",
            "also",
            "and",
            "are",
            "because",
            "between",
            "from",
            "into",
            "that",
            "the",
            "their",
            "these",
            "this",
            "with",
            "within"
        ]);

    const counts = {};

    String(summaryText || "")
        .toLowerCase()
        .match(/\b[a-z][a-z-]{4,}\b/g)
        ?.forEach(word => {

            if (stopWords.has(word)) return;

            counts[word] =
                (counts[word] || 0) + 1;
        });

    const concepts =
        Object.entries(counts)
            .sort((first, second) => second[1] - first[1])
            .slice(0, 4)
            .map(([word]) =>
                word.charAt(0).toUpperCase() + word.slice(1)
            );

    return concepts.length > 0
        ? concepts.join(", ")
        : "Concepts pending";
};

const buildSummaryQuickInsights = summaryText => {

    const section =
        document.createElement("section");

    section.className = "summary-quick-insights";

    const label =
        document.createElement("p");

    label.className = "workspace-section-label";
    label.textContent = "Quick Insights";

    const grid =
        document.createElement("div");

    grid.className = "summary-insight-grid";

    [
        ["Main Topic", inferSummaryTopic(summaryText)],
        ["Difficulty", inferDifficulty(studyDocumentState.insights?.mode)],
        ["Reading Time", estimateReadingTime(summaryText)],
        ["Key Concepts", inferKeyConcepts(summaryText)]
    ].forEach(([title, value]) => {

        const card =
            document.createElement("div");

        card.className = "summary-insight-card";

        const cardLabel =
            document.createElement("p");

        cardLabel.textContent = title;

        const cardValue =
            document.createElement("strong");

        cardValue.textContent = value;

        card.append(cardLabel, cardValue);
        grid.appendChild(card);
    });

    section.append(label, grid);

    return section;
};

const buildSummaryActions = () => {

    const actionArea =
        document.createElement("section");

    actionArea.className = "summary-actions";

    [
        ["Copy Summary", "copy"],
        ["Export Notes", "export"],
        ["Open Beginner Mode", "beginner"]
    ].forEach(([label, action]) => {

        const button =
            document.createElement("button");

        button.type = "button";
        button.className = "summary-action-btn";
        button.dataset.summaryAction = action;
        button.textContent = label;

        actionArea.appendChild(button);
    });

    return actionArea;
};

const copySummaryToClipboard = async button => {

    const text =
        latestSummaryText.trim();

    if (!text) return;

    try {

        await navigator.clipboard.writeText(text);

        const originalText =
            button.textContent;

        button.textContent = "Copied";

        window.setTimeout(() => {

            button.textContent = originalText;
        }, 1600);

    } catch (error) {

        console.error(error);
    }
};

const exportSummaryNotes = () => {

    const text =
        latestSummaryText.trim();

    if (!text) return;

    const safeName =
        (studyDocumentState.documentName || "summary")
            .replace(/\.[^/.]+$/, "")
            .replace(/[^a-z0-9-_]+/gi, "-")
            .replace(/^-+|-+$/g, "")
            .toLowerCase() || "summary";

    const blob =
        new Blob(
            [text],
            { type: "text/plain;charset=utf-8" }
        );

    const url =
        URL.createObjectURL(blob);

    const link =
        document.createElement("a");

    link.href = url;
    link.download = `${safeName}-summary-notes.txt`;
    link.click();

    URL.revokeObjectURL(url);
};

const getExamRevisionMinutes = notes => {

    const explicitMinutes =
        Number(notes?.estimated_revision_minutes);

    if (Number.isFinite(explicitMinutes) && explicitMinutes > 0) {

        return Math.round(explicitMinutes);
    }

    const chunkCount =
        Number(studyDocumentState.insights?.chunkCount || 0);

    if (chunkCount > 0) {

        return Math.max(5, Math.ceil(chunkCount / 3));
    }

    return 10;
};

const renderExamSnapshot = (
    container,
    notes = null
) => {

    if (!container) return null;

    const insights =
        studyDocumentState.insights;

    const snapshot =
        document.createElement("section");

    snapshot.className = "exam-revision-snapshot";

    [
        studyDocumentState.documentName || "No document uploaded",
        insights
            ? `${insights.chunkCount} ${insights.chunkCount === 1 ? "chunk" : "chunks"} indexed`
            : "No chunks indexed",
        `Mode: ${formatStudyMode(insights ? insights.mode : selectedMode)}`,
        `${getExamRevisionMinutes(notes)} min revision`
    ].forEach(value => {

        const item =
            document.createElement("span");

        item.textContent = value;

        snapshot.appendChild(item);
    });

    container.appendChild(snapshot);

    return snapshot;
};

const renderExamLoadingState = container => {

    if (!container) return null;

    const loadingCard =
        document.createElement("section");

    loadingCard.className = "exam-revision-section exam-loading-state";
    loadingCard.id = "examLoadingState";

    const title =
        document.createElement("h2");

    title.textContent = "Building revision notebook";

    const note =
        document.createElement("p");

    note.textContent =
        "Identifying high-priority topics, likely questions, and key definitions...";

    loadingCard.append(title, note);
    container.appendChild(loadingCard);

    return loadingCard;
};

const renderExamErrorState = (
    container,
    message
) => {

    if (!container) return null;

    const errorCard =
        document.createElement("section");

    errorCard.className = "exam-revision-section exam-loading-state";

    const title =
        document.createElement("h2");

    title.textContent = "Exam notes unavailable";

    const details =
        document.createElement("p");

    details.textContent = message;

    errorCard.append(title, details);
    container.appendChild(errorCard);

    return errorCard;
};

const getFallbackExamNotes = () => ({
    estimated_revision_minutes: getExamRevisionMinutes(),
    important_topics: [
        {
            title: "Core Concepts",
            explanation:
                "Review the central ideas from the uploaded material before moving into detailed questions.",
            points: [
                "Identify recurring terms",
                "Connect definitions to examples",
                "Prioritize high-frequency sections"
            ],
            example: "A chapter concept converted into a short exam answer"
        }
    ],
    practice_questions: {
        three_mark: [
            "Define the main concept discussed in the document.",
            "List any three important points from the uploaded material."
        ],
        five_mark: [
            "Explain the relationship between two major ideas in the document.",
            "Describe the importance of the topic with examples."
        ],
        long: [
            "Discuss the uploaded material as a structured exam answer."
        ]
    },
    key_concepts: [
        {
            term: "Revision Focus",
            definition:
                "The most important concepts to revise before attempting exam questions."
        }
    ],
    revision_checklist: [
        {
            text: "Important topics revised",
            completed: true
        },
        {
            text: "Practice questions attempted",
            completed: false
        }
    ]
});

const appendExamSectionHeader = (
    section,
    label,
    title
) => {

    const sectionLabel =
        document.createElement("p");

    sectionLabel.className = "workspace-section-label";
    sectionLabel.textContent = label;

    const heading =
        document.createElement("h2");

    heading.textContent = title;

    section.append(sectionLabel, heading);
};

const renderExamTopics = topics => {

    const section =
        document.createElement("section");

    section.className = "exam-revision-section exam-topics-section";

    appendExamSectionHeader(
        section,
        "Important Topics",
        "High-priority revision topics"
    );

    const list =
        document.createElement("div");

    list.className = "exam-topic-list";

    (Array.isArray(topics) ? topics : [])
        .forEach((topic, index) => {

        const block =
            document.createElement("article");

        block.className = "exam-topic-block";

        const heading =
            document.createElement("h3");

        heading.textContent =
            `${index + 1}. ${topic.title || "Revision Topic"}`;

        const explanation =
            document.createElement("p");

        explanation.textContent =
            topic.explanation || "Review this topic from the uploaded material.";

        const points =
            document.createElement("ul");

        (Array.isArray(topic.points) ? topic.points : [])
            .slice(0, 4)
            .forEach(point => {

                const item =
                    document.createElement("li");

                item.textContent = point;

                points.appendChild(item);
            });

        const example =
            document.createElement("div");

        example.className = "exam-mini-example";

        const exampleLabel =
            document.createElement("span");

        exampleLabel.textContent = "Example:";

        const exampleText =
            document.createElement("p");

        exampleText.textContent =
            topic.example || "Connect this topic to a short exam example.";

        example.append(exampleLabel, exampleText);

        block.append(
            heading,
            explanation,
            points,
            example
        );

            list.appendChild(block);
        });

    section.appendChild(list);

    return section;
};

const renderQuestionList = (
    title,
    questions
) => {

    const group =
        document.createElement("div");

    group.className = "exam-question-group";

    const heading =
        document.createElement("h3");

    heading.textContent = title;

    const list =
        document.createElement("ul");

    (Array.isArray(questions) ? questions : [])
        .forEach(question => {

            const item =
                document.createElement("li");

            item.textContent = question;

            list.appendChild(item);
        });

    group.append(heading, list);

    return group;
};

const renderExamQuestions = questions => {

    const section =
        document.createElement("section");

    section.className = "exam-revision-section exam-questions-section";

    appendExamSectionHeader(
        section,
        "Practice Questions",
        "Likely exam preparation questions"
    );

    section.append(
        renderQuestionList(
            "3-Mark Questions",
            questions.three_mark || []
        ),
        renderQuestionList(
            "5-Mark Questions",
            questions.five_mark || []
        ),
        renderQuestionList(
            "Long Questions",
            questions.long || []
        )
    );

    return section;
};

const renderExamConcepts = concepts => {

    const section =
        document.createElement("section");

    section.className = "exam-revision-section exam-concepts-section";

    appendExamSectionHeader(
        section,
        "Key Concepts",
        "Quick revision flashcards"
    );

    const cards =
        document.createElement("div");

    cards.className = "exam-flashcard-list";

    (Array.isArray(concepts) ? concepts : [])
        .forEach(concept => {

        const card =
            document.createElement("article");

        card.className = "exam-flashcard";

        const term =
            document.createElement("h3");

        term.textContent =
            concept.term || "Key Concept";

        const definition =
            document.createElement("p");

        definition.textContent =
            `→ ${concept.definition || "Short definition unavailable."}`;

        card.append(term, definition);
            cards.appendChild(card);
        });

    section.appendChild(cards);

    return section;
};

const renderExamChecklist = checklist => {

    const section =
        document.createElement("section");

    section.className = "exam-revision-section exam-checklist-section";

    appendExamSectionHeader(
        section,
        "Revision Checklist",
        "Final progress before the exam"
    );

    const list =
        document.createElement("div");

    list.className = "exam-checklist";

    (Array.isArray(checklist) ? checklist : [])
        .forEach(item => {

        const row =
            document.createElement("label");

        row.className = "exam-check-item";

        if (item.completed) {

            row.classList.add("completed");
        }

        const checkbox =
            document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = Boolean(item.completed);
        checkbox.addEventListener("change", () => {
            row.classList.toggle("completed", checkbox.checked);
        });

        const text =
            document.createElement("span");

        text.textContent =
            item.text || "Revision task";

        row.append(checkbox, text);
            list.appendChild(row);
        });

    section.appendChild(list);

    return section;
};

const renderExamNotes = notes => {

    const examContent =
        document.getElementById("examContent");

    if (!examContent) return;

    if (!hasValidExamNotes(notes)) {
        examContent.replaceChildren();
        renderExamSnapshot(examContent, null);
        renderExamErrorState(
            examContent,
            "Generated exam notes were incomplete. Please try again."
        );
        return;
    }

    const revisionNotes = notes;

    examContent.replaceChildren();

    renderExamSnapshot(
        examContent,
        revisionNotes
    );

    const actionArea = document.createElement("section");
    actionArea.className = "summary-actions";

    [
        ["Copy Exam Notes", "copy-exam"],
        ["Export Exam Notes", "export-exam"]
    ].forEach(([label, action]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "summary-action-btn";
        button.dataset.summaryAction = action;
        button.textContent = label;
        actionArea.appendChild(button);
    });

    examContent.append(
        renderExamTopics(
            revisionNotes.important_topics || []
        ),
        renderExamQuestions(
            revisionNotes.practice_questions || {}
        ),
        renderExamConcepts(
            revisionNotes.key_concepts || []
        ),
        renderExamChecklist(
            revisionNotes.revision_checklist || []
        ),
        actionArea
    );
};

const getFallbackBeginnerGuide = () => {

    const topic =
        inferSummaryTopic(
            studyDocumentState.preview ||
            studyDocumentState.documentName
        );

    return {
        topic,
        learning_level: "Beginner",
        estimated_learning_minutes: 12,
        difficulty: "Easy → Medium",
        simplified_explanation: {
            title: `What is ${topic}?`,
            paragraphs: [
                "This guide breaks the uploaded material into simple ideas so you can understand the topic without heavy textbook language.",
                "Start with the basic meaning, then follow the steps, examples, and revision points to build confidence."
            ],
            analogy:
                "Think of it like learning a new route: first you understand the destination, then each turn starts to make sense."
        },
        how_it_works: [
            {
                label: "Step 1",
                title: "Notice the main idea",
                description:
                    "Identify what the topic is mainly trying to explain."
            },
            {
                label: "Step 2",
                title: "Break it into parts",
                description:
                    "Separate difficult terms into smaller, easier pieces."
            },
            {
                label: "Step 3",
                title: "Connect it to examples",
                description:
                    "Use real situations to remember why the idea matters."
            }
        ],
        examples: [
            {
                title: "Everyday Learning",
                description:
                    "A complex definition becomes easier when it is linked to a familiar real-life situation."
            },
            {
                title: "Exam Preparation",
                description:
                    "Short explanations help you form clear answers instead of memorizing long paragraphs."
            },
            {
                title: "Revision",
                description:
                    "Quick takeaways make it easier to recall the topic before a test."
            }
        ],
        takeaways: [
            "Focus on the main idea first",
            "Break complex topics into smaller parts",
            "Use examples to remember concepts",
            "Revise with short points before exams"
        ],
        learned: [
            "What the topic is about",
            "How to simplify difficult ideas",
            "Why examples make learning easier",
            "How to revise the material quickly"
        ]
    };
};

const renderBeginnerLearningSnapshot = (
    container,
    guide
) => {

    if (!container) return null;

    const snapshot =
        document.createElement("section");

    snapshot.className = "beginner-learning-snapshot";

    [
        ["Topic", guide.topic || "Study Material"],
        ["Learning Level", guide.learning_level || "Beginner"],
        [
            "Estimated Learning Time",
            `${guide.estimated_learning_minutes || 12} mins`
        ],
        ["Difficulty", guide.difficulty || "Easy → Medium"]
    ].forEach(([label, value]) => {

        const item =
            document.createElement("div");

        const itemLabel =
            document.createElement("span");

        itemLabel.textContent = label;

        const itemValue =
            document.createElement("strong");

        itemValue.textContent = value;

        item.append(itemLabel, itemValue);
        snapshot.appendChild(item);
    });

    container.appendChild(snapshot);

    return snapshot;
};

const renderBeginnerLoadingState = container => {

    if (!container) return null;

    const loadingCard =
        document.createElement("section");

    loadingCard.className = "beginner-learning-section beginner-loading-state";
    loadingCard.id = "beginnerLoadingState";

    const heading =
        document.createElement("h2");

    heading.textContent = "Preparing beginner guide";

    const note =
        document.createElement("p");

    note.textContent =
        "Simplifying concepts, building examples, and arranging a gentle learning path...";

    loadingCard.append(heading, note);
    container.appendChild(loadingCard);

    return loadingCard;
};

const createBeginnerSection = (
    label,
    title,
    className
) => {

    const section =
        document.createElement("section");

    section.className =
        `beginner-learning-section ${className}`.trim();

    const sectionLabel =
        document.createElement("p");

    sectionLabel.className = "workspace-section-label";
    sectionLabel.textContent = label;

    const heading =
        document.createElement("h2");

    heading.textContent = title;

    section.append(sectionLabel, heading);

    return section;
};

const renderSimplifiedExplanation = guide => {

    const explanation =
        guide.simplified_explanation || {};

    const section =
        createBeginnerSection(
            "Simplified Explanation",
            explanation.title || "What does this mean?",
            "beginner-explanation-section"
        );

    const body =
        document.createElement("div");

    body.className = "beginner-explanation-body";

    (Array.isArray(explanation.paragraphs)
        ? explanation.paragraphs
        : []
    ).forEach(paragraphText => {

        const paragraph =
            document.createElement("p");

        paragraph.textContent = paragraphText;

        body.appendChild(paragraph);
    });

    const analogy =
        document.createElement("div");

    analogy.className = "beginner-analogy";

    const analogyLabel =
        document.createElement("span");

    analogyLabel.textContent = "Think of it like:";

    const analogyText =
        document.createElement("p");

    analogyText.textContent =
        explanation.analogy || "A difficult idea made easier with a familiar example.";

    analogy.append(analogyLabel, analogyText);
    body.appendChild(analogy);
    section.appendChild(body);

    return section;
};

const renderHowItWorks = steps => {

    const stepList =
        Array.isArray(steps)
            ? steps
            : [];

    const section =
        createBeginnerSection(
            "Learning Flow",
            "How It Works",
            "beginner-flow-section"
        );

    const flow =
        document.createElement("div");

    flow.className = "beginner-step-flow";

    stepList.forEach((step, index) => {

            const item =
                document.createElement("article");

            item.className = "beginner-step";

            const stepLabel =
                document.createElement("span");

            stepLabel.textContent =
                step.label || `Step ${index + 1}`;

            const stepTitle =
                document.createElement("h3");

            stepTitle.textContent =
                step.title || "Learning step";

            const stepDescription =
                document.createElement("p");

            stepDescription.textContent =
                step.description || "Understand this part before moving forward.";

            item.append(
                stepLabel,
                stepTitle,
                stepDescription
            );

            flow.appendChild(item);

            if (index < stepList.length - 1) {

                const connector =
                    document.createElement("div");

                connector.className = "beginner-step-connector";
                connector.textContent = "↓";

                flow.appendChild(connector);
            }
        });

    section.appendChild(flow);

    return section;
};

const renderBeginnerExamples = examples => {

    const section =
        createBeginnerSection(
            "Real-World Examples",
            "Examples you can remember",
            "beginner-examples-section"
        );

    const cards =
        document.createElement("div");

    cards.className = "beginner-example-list";

    (Array.isArray(examples) ? examples : [])
        .forEach(example => {

            const card =
                document.createElement("article");

            card.className = "beginner-example-card";

            const title =
                document.createElement("h3");

            title.textContent =
                example.title || "Example";

            const description =
                document.createElement("p");

            description.textContent =
                example.description || "A simple real-world connection.";

            card.append(title, description);
            cards.appendChild(card);
        });

    section.appendChild(cards);

    return section;
};

const renderBeginnerTakeaways = takeaways => {

    const section =
        createBeginnerSection(
            "Plain-Language Takeaways",
            "Quick Revision Points",
            "beginner-takeaways-section"
        );

    const list =
        document.createElement("ul");

    list.className = "beginner-takeaway-list";

    (Array.isArray(takeaways) ? takeaways : [])
        .forEach(takeaway => {

            const item =
                document.createElement("li");

            item.textContent = takeaway;

            list.appendChild(item);
        });

    section.appendChild(list);

    return section;
};

const renderWhatYouLearned = learned => {

    const section =
        createBeginnerSection(
            "Completion",
            "What You Learned",
            "beginner-completion-section"
        );

    const list =
        document.createElement("div");

    list.className = "beginner-learned-list";

    (Array.isArray(learned) ? learned : [])
        .forEach(itemText => {

            const item =
                document.createElement("div");

            item.className = "beginner-learned-item";

            const check =
                document.createElement("span");

            check.textContent = "✓";

            const text =
                document.createElement("p");

            text.textContent = itemText;

            item.append(check, text);
            list.appendChild(item);
        });

    section.appendChild(list);

    return section;
};

const renderBeginnerContent = guide => {

    const beginnerContent =
        document.getElementById("beginnerContent");

    if (!beginnerContent) return;

    if (!hasValidBeginnerGuide(guide)) {
        beginnerContent.replaceChildren();
        renderErrorState(
            beginnerContent,
            "Generated beginner guide was incomplete. Please try again.",
            "Beginner guide unavailable"
        );
        return;
    }

    const learningGuide = guide;

    const snapshot =
        renderBeginnerLearningSnapshot(
            document.createElement("div"),
            learningGuide
        );

    const actionArea = document.createElement("section");
    actionArea.className = "summary-actions";

    [
        ["Copy Guide", "copy-beginner"],
        ["Export Guide", "export-beginner"]
    ].forEach(([label, action]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "summary-action-btn";
        button.dataset.summaryAction = action;
        button.textContent = label;
        actionArea.appendChild(button);
    });

    beginnerContent.replaceChildren(
        snapshot,
        renderSimplifiedExplanation(learningGuide),
        renderHowItWorks(
            learningGuide.how_it_works || []
        ),
        renderBeginnerExamples(
            learningGuide.examples || []
        ),
        renderBeginnerTakeaways(
            learningGuide.takeaways || []
        ),
        renderWhatYouLearned(
            learningGuide.learned || []
        ),
        actionArea
    );
};

// =========================
// ASK QUESTIONS
// =========================

const handleAskQuestion = async () => {

        const questionInput =
            document.getElementById("questionInput");

        if (!questionInput) return;

        const query =
            questionInput.value.trim();

        if (!query) return;

        const chatMessages =
            document.getElementById("chatMessages");

        if (!chatMessages) return;

        const askButton =
            document.getElementById("askButton");

        if (askButton?.disabled) return;

        if (askButton) {
            askButton.disabled = true;
        }

        hideWorkspacePlaceholder();

        renderChatMessage({
            role: "user",
            content: query
        });

        questionInput.value = "";

        renderLoadingState(
            chatMessages,
            "chatLoadingState",
            [
                "Analyzing question...",
                "Searching document embeddings...",
                "Generating AI response..."
            ]
        );

        try {

            const response = await fetch(
                "/ask-question",
                {

                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        question: query,
                        session_id: studyDocumentState.sessionId
                    })

                }
            );

            const data = await parseJsonSafely(response);

            removeWorkspaceNode("chatLoadingState");

            if (!response.ok || data.error) {

                renderErrorState(
                    chatMessages,
                    data.error || "Unable to retrieve response.",
                    "AI response unavailable"
                );

                return;
            }

            renderChatMessage({
                role: "assistant",
                content:
                    data.answer || "No response generated.",
                sources:
                    Array.isArray(data.sources)
                        ? data.sources
                        : []
            });

        } catch (error) {

            removeWorkspaceNode("chatLoadingState");

            renderErrorState(
                chatMessages,
                "Failed to retrieve response.",
                "AI response unavailable"
            );

            console.error(error);
        } finally {
            if (askButton) {
                askButton.disabled = false;
            }
        }

};

document.addEventListener("click", event => {

    const askButton =
        event.target.closest("#askButton");

    if (!askButton) return;

    handleAskQuestion();
});

document.addEventListener("keydown", event => {

    if (
        event.key !== "Enter" ||
        event.shiftKey ||
        event.target.id !== "questionInput"
    ) return;

    event.preventDefault();

    handleAskQuestion();
});

const initializeStudyWorkspace = async () => {
    if (!document.querySelector(".study-layout")) return;

    setFeatureButtonsEnabled(false);
    setModeButtonsLocked(false);
    clearActiveSessionHighlight();
    await loadRecentSessions();
    await restoreStudySession();

    renderDocumentWorkspace();
};

initializeStudyWorkspace();

});
