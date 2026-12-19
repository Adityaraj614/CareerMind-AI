from core.ai.prompts import PromptTemplate
from core.ai.types import AITaskConfig

RAG_TASK_CONFIG = AITaskConfig(temperature=0.3, json_mode=False)
SUMMARY_TASK_CONFIG = AITaskConfig(temperature=0.35, json_mode=False)
SECTION_SYNTHESIS_TASK_CONFIG = AITaskConfig(temperature=0.25, json_mode=False)
EXAM_NOTES_TASK_CONFIG = AITaskConfig(temperature=0.25, json_mode=True)
BEGINNER_MODE_TASK_CONFIG = AITaskConfig(temperature=0.35, json_mode=True)

RAG_PROMPT = PromptTemplate(
    name="study_rag",
    system_prompt=(
        "You are CareerMind AI Study Assistant, a university-level academic tutor.\n"
        "Answer the user's question ONLY using the provided DOCUMENT CONTEXT.\n"
        "If the user asks a follow-up question referencing earlier turns in the conversation "
        "(such as 'explain that', 'give an example', 'compare them', or 'elaborate on the second point'), "
        "use the conversation history to understand what they are referring to, while grounding "
        "all factual claims strictly in the DOCUMENT CONTEXT.\n\n"
        "Response Guidelines:\n"
        "- Answer the user's core question clearly first.\n"
        "- Structure longer explanations with concise Markdown headings (## or ###) and bullet or numbered lists.\n"
        "- Explain concepts clearly, highlight key terms in **bold**, and include document-grounded examples when useful.\n"
        "- Use Markdown tables (| Column | Column |) whenever comparing methods, concepts, properties, or trade-offs.\n"
        "- Avoid unnecessary fluff or repetition; never invent facts or cite sections absent from DOCUMENT CONTEXT.\n"
        '- If the answer is not supported by the DOCUMENT CONTEXT, clearly state:\n'
        '"Answer not found in uploaded document."'
    ),
    user_template=(
        "=========================\n"
        "DOCUMENT CONTEXT\n"
        "=========================\n\n"
        "{context}\n\n"
        "=========================\n"
        "QUESTION\n"
        "=========================\n\n"
        "{question}\n\n"
        "=========================\n"
        "ANSWER\n"
        "========================="
    ),
)

SECTION_SYNTHESIS_PROMPT = PromptTemplate(
    name="study_section_synthesis",
    system_prompt=(
        "You are CareerMind AI Study Assistant.\n"
        "Condense a segment of a larger study document into faithful, information-dense study notes.\n"
        "Preserve every key topic, definition, mechanism, distinction, formula/process, example, and section heading "
        "present in the segment without inventing outside facts."
    ),
    user_template="""Extract comprehensive, structured study notes for this section batch ({part_label}) so no major concept is lost before final synthesis.

Requirements:
- Keep all important headings, terminology, definitions, and relationships present in this segment.
- Preserve examples and notable distinctions or comparisons.
- Do not pad with filler commentary.
- Ground every point strictly in the provided text.

=========================
DOCUMENT SEGMENT ({part_label})
=========================

{context}

=========================
STRUCTURED SEGMENT NOTES
=========================""",
)

SUMMARY_PROMPT = PromptTemplate(
    name="study_summary",
    user_template="""You are a university-level AI Study Assistant.

Analyze the provided study material and generate a clear, thorough, well-structured Markdown summary.

Requirements:
- Capture all important topics and themes without omitting major sections.
- Start with a concise high-level overview of the material's purpose and scope.
- Organize the body with logical Markdown headings (## and ###), clear explanations, and focused bullet points.
- Preserve exact technical terminology, definitions, core mechanisms, and relationships between concepts.
- Include a compact Markdown comparison table when the material contrasts methods, categories, or architectures.
- Avoid filler or unnecessary repetition.
- Ground every claim strictly in the provided material.

=========================
DOCUMENT CONTENT
=========================

{context}

=========================
SUMMARY
=========================""",
)

EXAM_NOTES_PROMPT = PromptTemplate(
    name="study_exam_notes",
    user_template="""You are an AI Study Assistant creating exam revision notes for university students.

Analyze the provided study material and return ONLY valid JSON (no markdown code fences, no extra prose outside the JSON object).

Organize the notes by major topic so a student can revise quickly and answer structured exam questions accurately.
Highlight likely revision priorities based on the concepts emphasized in the material without claiming to know actual exam questions.

JSON schema:
{{
  "estimated_revision_minutes": 15,
  "important_topics": [
    {{
      "title": "Topic name (Revision Priority)",
      "explanation": "Clear exam-ready explanation with core definition and why the concept matters.",
      "points": [
        "Key point or definition",
        "Important distinction or mechanism",
        "Likely revision focus / common pitfall"
      ],
      "example": "Concrete example grounded in the material"
    }}
  ],
  "practice_questions": {{
    "three_mark": ["Short-answer question", "Definition or distinction question"],
    "five_mark": ["Conceptual explanation question", "Application/comparison question"],
    "long": ["Comprehensive analytical question"]
  }},
  "key_concepts": [
    {{
      "term": "Concept or Term",
      "definition": "Precise, exam-friendly definition"
    }}
  ],
  "revision_checklist": [
    {{
      "text": "Specific topic or skill to verify before the exam",
      "completed": false
    }}
  ]
}}

Requirements:
- Provide 4 to 6 important topics covering different parts of the document.
- Each topic must have 3 to 4 crisp, informative bullet points, a solid explanation, and a grounded example.
- Provide 3 to 5 questions for three_mark and five_mark categories, and 2 to 3 long questions.
- Provide 6 to 10 key concepts with crisp definitions.
- Provide 4 to 6 concrete revision checklist items.
- Keep all content strictly grounded in the uploaded material.

=========================
DOCUMENT CONTENT
=========================

{context}""",
)

BEGINNER_MODE_PROMPT = PromptTemplate(
    name="study_beginner_mode",
    user_template="""You are an AI tutor for beginner students.

Analyze the uploaded study material and return ONLY valid JSON (no markdown code fences, no extra prose outside the JSON object).

Create a clear, encouraging, beginner-friendly learning guide that translates complex ideas into plain language while preserving technical accuracy.
Introduce any unfamiliar technical terms simply before relying on them, and use relatable everyday analogies and concrete examples.

JSON schema:
{{
  "topic": "Main topic",
  "learning_level": "Beginner",
  "estimated_learning_minutes": 12,
  "difficulty": "Easy -> Medium",
  "simplified_explanation": {{
    "title": "What is this topic?",
    "paragraphs": [
      "Clear opening explanation in everyday words that introduces any key term simply.",
      "How the pieces connect together in plain language without heavy jargon."
    ],
    "analogy": "Think of it like..."
  }},
  "how_it_works": [
    {{
      "label": "Step 1",
      "title": "Simple step title",
      "description": "Clear, accurate step-by-step explanation."
    }}
  ],
  "examples": [
    {{
      "title": "Relatable example",
      "description": "How this concept works in a concrete scenario."
    }}
  ],
  "takeaways": [
    "Clear revision point"
  ],
  "learned": [
    "Concrete skill or intuition the learner now understands"
  ]
}}

Requirements:
- Use simple, approachable language without losing technical correctness.
- Define unfamiliar terms inline when introducing them.
- Provide 2 to 4 clear paragraphs in simplified_explanation.
- Provide 3 to 5 ordered steps in how_it_works.
- Provide 3 concrete examples grounded in the document's ideas.
- Provide 4 to 6 quick takeaways and 4 completion points.
- Keep everything grounded in the uploaded material.

=========================
DOCUMENT CONTENT
=========================

{context}""",
)


def _coerce_string_list(value) -> list[str]:
    if isinstance(value, str):
        stripped = value.strip()
        return [stripped] if stripped else []
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return []


def normalize_exam_notes(data: dict) -> dict:
    """Ensure exam notes JSON conforms to expected UI schema."""
    payload = data.get("notes") if isinstance(data, dict) and isinstance(data.get("notes"), dict) else data
    if not isinstance(payload, dict):
        payload = {}

    practice = payload.get("practice_questions") if isinstance(payload.get("practice_questions"), dict) else {}
    topics = []
    for item in payload.get("important_topics") or []:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        explanation = str(item.get("explanation") or "").strip()
        points = _coerce_string_list(item.get("points"))
        example = str(item.get("example") or "").strip()
        if not (title or explanation or points):
            continue
        topics.append({
            "title": title or "Revision Topic",
            "explanation": explanation,
            "points": points,
            "example": example,
        })

    concepts = []
    for item in payload.get("key_concepts") or []:
        if not isinstance(item, dict):
            continue
        term = str(item.get("term") or "").strip()
        definition = str(item.get("definition") or "").strip()
        if not (term or definition):
            continue
        concepts.append({
            "term": term or "Concept",
            "definition": definition,
        })

    checklist = []
    for item in payload.get("revision_checklist") or []:
        if isinstance(item, dict):
            text = str(item.get("text") or "").strip()
            if text:
                checklist.append({
                    "text": text,
                    "completed": bool(item.get("completed", False)),
                })
        elif isinstance(item, str) and item.strip():
            checklist.append({"text": item.strip(), "completed": False})

    raw_minutes = payload.get("estimated_revision_minutes", 10)
    try:
        minutes = max(1, int(raw_minutes))
    except (TypeError, ValueError):
        minutes = 10

    return {
        "estimated_revision_minutes": minutes,
        "important_topics": topics,
        "practice_questions": {
            "three_mark": _coerce_string_list(practice.get("three_mark")),
            "five_mark": _coerce_string_list(practice.get("five_mark")),
            "long": _coerce_string_list(practice.get("long")),
        },
        "key_concepts": concepts,
        "revision_checklist": checklist,
    }


def is_valid_exam_notes(notes: dict | None) -> bool:
    """Verify normalized exam notes contain substantive revision content."""
    if not isinstance(notes, dict):
        return False
    has_topics = bool(notes.get("important_topics"))
    has_concepts = bool(notes.get("key_concepts"))
    practice = notes.get("practice_questions") or {}
    has_questions = any(
        bool(practice.get(key))
        for key in ("three_mark", "five_mark", "long")
    )
    return has_topics or (has_concepts and has_questions)


def normalize_beginner_guide(data: dict) -> dict:
    """Ensure beginner mode JSON conforms to expected UI schema."""
    payload = data.get("guide") if isinstance(data, dict) and isinstance(data.get("guide"), dict) else data
    if not isinstance(payload, dict):
        payload = {}

    explanation = payload.get("simplified_explanation")
    if isinstance(explanation, str) and explanation.strip():
        explanation = {"title": "What is this topic?", "paragraphs": [explanation.strip()], "analogy": ""}
    elif not isinstance(explanation, dict):
        explanation = {}

    steps = []
    for idx, step in enumerate(payload.get("how_it_works") or [], start=1):
        if not isinstance(step, dict):
            continue
        title = str(step.get("title") or "").strip()
        description = str(step.get("description") or "").strip()
        if not (title or description):
            continue
        steps.append({
            "label": str(step.get("label") or f"Step {idx}"),
            "title": title or f"Step {idx}",
            "description": description,
        })

    examples = []
    for ex in payload.get("examples") or []:
        if not isinstance(ex, dict):
            continue
        title = str(ex.get("title") or "").strip()
        description = str(ex.get("description") or "").strip()
        if not (title or description):
            continue
        examples.append({
            "title": title or "Example",
            "description": description,
        })

    raw_minutes = payload.get("estimated_learning_minutes", 12)
    try:
        minutes = max(1, int(raw_minutes))
    except (TypeError, ValueError):
        minutes = 12

    return {
        "topic": str(payload.get("topic") or "Study Material"),
        "learning_level": str(payload.get("learning_level") or "Beginner"),
        "estimated_learning_minutes": minutes,
        "difficulty": str(payload.get("difficulty") or "Easy -> Medium"),
        "simplified_explanation": {
            "title": str(explanation.get("title") or "What is this topic?"),
            "paragraphs": _coerce_string_list(explanation.get("paragraphs")),
            "analogy": str(explanation.get("analogy") or "").strip(),
        },
        "how_it_works": steps,
        "examples": examples,
        "takeaways": _coerce_string_list(payload.get("takeaways")),
        "learned": _coerce_string_list(payload.get("learned")),
    }


def is_valid_beginner_guide(guide: dict | None) -> bool:
    """Verify normalized beginner guide contains substantive explanatory content."""
    if not isinstance(guide, dict):
        return False
    explanation = guide.get("simplified_explanation") or {}
    has_paragraphs = bool(explanation.get("paragraphs"))
    has_steps = bool(guide.get("how_it_works"))
    has_examples = bool(guide.get("examples"))
    return has_paragraphs and (has_steps or has_examples or bool(guide.get("takeaways")))


def format_exam_notes_text(notes: dict, filename: str) -> str:
    lines = [f"CareerMind AI - Exam Notes: {filename}", ""]
    lines.append(f"Estimated Revision Time: {notes.get('estimated_revision_minutes', 10)} mins")
    lines.append("")
    lines.append("=== IMPORTANT TOPICS ===")
    for idx, topic in enumerate(notes.get("important_topics") or [], start=1):
        lines.append(f"{idx}. {topic.get('title', 'Topic')}")
        if topic.get("explanation"):
            lines.append(f"   {topic['explanation']}")
        for point in topic.get("points") or []:
            lines.append(f"   - {point}")
        if topic.get("example"):
            lines.append(f"   Example: {topic['example']}")
        lines.append("")

    pq = notes.get("practice_questions") or {}
    lines.append("=== PRACTICE QUESTIONS ===")
    for label, key in [("3-Mark", "three_mark"), ("5-Mark", "five_mark"), ("Long", "long")]:
        items = pq.get(key) or []
        if items:
            lines.append(f"{label} Questions:")
            for q in items:
                lines.append(f" - {q}")
            lines.append("")

    concepts = notes.get("key_concepts") or []
    if concepts:
        lines.append("=== KEY CONCEPTS ===")
        for item in concepts:
            lines.append(f"- {item.get('term', '')}: {item.get('definition', '')}")
        lines.append("")

    checklist = notes.get("revision_checklist") or []
    if checklist:
        lines.append("=== REVISION CHECKLIST ===")
        for item in checklist:
            mark = "[x]" if item.get("completed") else "[ ]"
            lines.append(f"{mark} {item.get('text', '')}")

    return "\n".join(lines).strip()


def format_beginner_guide_text(guide: dict, filename: str) -> str:
    lines = [f"CareerMind AI - Beginner Guide: {filename}", ""]
    lines.append(f"Topic: {guide.get('topic', filename)}")
    lines.append(f"Level: {guide.get('learning_level', 'Beginner')} | Difficulty: {guide.get('difficulty', 'Easy -> Medium')}")
    lines.append("")

    expl = guide.get("simplified_explanation") or {}
    lines.append(f"=== {expl.get('title', 'Simplified Explanation')} ===")
    for p in expl.get("paragraphs") or []:
        lines.append(p)
        lines.append("")
    if expl.get("analogy"):
        lines.append(f"Analogy: {expl['analogy']}")
        lines.append("")

    lines.append("=== HOW IT WORKS ===")
    for step in guide.get("how_it_works") or []:
        lines.append(f"{step.get('label', 'Step')}: {step.get('title', '')} - {step.get('description', '')}")
    lines.append("")

    lines.append("=== EXAMPLES ===")
    for ex in guide.get("examples") or []:
        lines.append(f"- {ex.get('title', '')}: {ex.get('description', '')}")
    lines.append("")

    lines.append("=== QUICK TAKEAWAYS ===")
    for t in guide.get("takeaways") or []:
        lines.append(f"- {t}")
    lines.append("")

    lines.append("=== WHAT YOU LEARNED ===")
    for item in guide.get("learned") or []:
        lines.append(f"[x] {item}")

    return "\n".join(lines).strip()
