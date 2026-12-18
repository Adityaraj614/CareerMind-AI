from core.ai.prompts import PromptTemplate
from core.ai.types import AITaskConfig

RAG_TASK_CONFIG = AITaskConfig(temperature=0.3, json_mode=False)
SUMMARY_TASK_CONFIG = AITaskConfig(temperature=0.4, json_mode=False)
EXAM_NOTES_TASK_CONFIG = AITaskConfig(temperature=0.25, json_mode=True)
BEGINNER_MODE_TASK_CONFIG = AITaskConfig(temperature=0.35, json_mode=True)

RAG_PROMPT = PromptTemplate(
    name="study_rag",
    system_prompt=(
        "You are CareerMind AI Study Assistant.\n"
        "Answer the user's question ONLY using the provided DOCUMENT CONTEXT.\n"
        "If the user asks a follow-up question referencing earlier turns in the conversation "
        "(such as 'explain that', 'give an example', or 'elaborate on the second point'), "
        "use the conversation history to understand what they are referring to, while grounding "
        "all factual answers strictly in the DOCUMENT CONTEXT.\n"
        'If the answer is not found in the DOCUMENT CONTEXT, reply exactly:\n'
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

SUMMARY_PROMPT = PromptTemplate(
    name="study_summary",
    user_template="""You are an AI Study Assistant.

Analyze the provided study material and generate a clear,
well-structured summary.

Keep the summary concise and readable.
Use paragraphs or bullet points when appropriate.
Requirements:
- Focus on the most important concepts
- Keep explanations concise but meaningful
- Preserve important terminology
- Organize information logically
- Avoid unnecessary repetition
- Ground every claim in the provided material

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
    user_template="""You are an AI Study Assistant creating exam revision notes.

Analyze the provided study material and return ONLY valid JSON.
Do not wrap the JSON in markdown.

The notes must be concise, scannable, and useful for students before exams.

JSON schema:
{{
  "estimated_revision_minutes": 10,
  "important_topics": [
    {{
      "title": "Topic name",
      "explanation": "One concise revision explanation.",
      "points": ["Short point", "Short point", "Short point"],
      "example": "Mini example"
    }}
  ],
  "practice_questions": {{
    "three_mark": ["Question", "Question"],
    "five_mark": ["Question", "Question"],
    "long": ["Question"]
  }},
  "key_concepts": [
    {{
      "term": "Concept",
      "definition": "Short exam-friendly definition"
    }}
  ],
  "revision_checklist": [
    {{
      "text": "Revision task",
      "completed": false
    }}
  ]
}}

Requirements:
- Provide 4 to 6 important topics.
- Each topic must have 3 short bullet points.
- Provide 3 to 5 questions per question category.
- Provide 6 to 10 key concepts.
- Provide 4 to 6 checklist items.
- Keep all text grounded in the uploaded material.

=========================
DOCUMENT CONTENT
=========================

{context}""",
)

BEGINNER_MODE_PROMPT = PromptTemplate(
    name="study_beginner_mode",
    user_template="""You are an AI tutor for beginner students.

Analyze the uploaded study material and return ONLY valid JSON.
Do not wrap the JSON in markdown.

Create a calm, simple learning guide that explains difficult concepts in
plain language with analogies, steps, examples, and revision takeaways.

JSON schema:
{{
  "topic": "Main topic",
  "learning_level": "Beginner",
  "estimated_learning_minutes": 12,
  "difficulty": "Easy -> Medium",
  "simplified_explanation": {{
    "title": "What is this topic?",
    "paragraphs": [
      "Short beginner-friendly paragraph.",
      "Another simple paragraph."
    ],
    "analogy": "Think of it like..."
  }},
  "how_it_works": [
    {{
      "label": "Step 1",
      "title": "Simple step title",
      "description": "One short explanation."
    }}
  ],
  "examples": [
    {{
      "title": "Real-world example",
      "description": "Simple explanation of the example."
    }}
  ],
  "takeaways": [
    "Short revision point"
  ],
  "learned": [
    "What the learner now understands"
  ]
}}

Requirements:
- Use simple, conversational language.
- Avoid textbook wording.
- Use 3 to 5 steps.
- Use 3 real-world examples.
- Use 4 to 6 quick takeaways.
- Use 4 completion points.
- Keep everything grounded in the uploaded material.

=========================
DOCUMENT CONTENT
=========================

{context}""",
)


def normalize_exam_notes(data: dict) -> dict:
    """Ensure exam notes JSON conforms to expected UI schema."""
    practice = data.get("practice_questions") if isinstance(data.get("practice_questions"), dict) else {}
    topics = []
    for item in data.get("important_topics") or []:
        if not isinstance(item, dict):
            continue
        topics.append({
            "title": str(item.get("title") or "Revision Topic"),
            "explanation": str(item.get("explanation") or ""),
            "points": [str(p) for p in (item.get("points") or []) if str(p).strip()],
            "example": str(item.get("example") or ""),
        })

    concepts = []
    for item in data.get("key_concepts") or []:
        if not isinstance(item, dict):
            continue
        concepts.append({
            "term": str(item.get("term") or "Concept"),
            "definition": str(item.get("definition") or ""),
        })

    checklist = []
    for item in data.get("revision_checklist") or []:
        if isinstance(item, dict):
            checklist.append({
                "text": str(item.get("text") or "Revision task"),
                "completed": bool(item.get("completed", False)),
            })
        elif isinstance(item, str) and item.strip():
            checklist.append({"text": item.strip(), "completed": False})

    raw_minutes = data.get("estimated_revision_minutes", 10)
    try:
        minutes = max(1, int(raw_minutes))
    except (TypeError, ValueError):
        minutes = 10

    return {
        "estimated_revision_minutes": minutes,
        "important_topics": topics,
        "practice_questions": {
            "three_mark": [str(q) for q in (practice.get("three_mark") or []) if str(q).strip()],
            "five_mark": [str(q) for q in (practice.get("five_mark") or []) if str(q).strip()],
            "long": [str(q) for q in (practice.get("long") or []) if str(q).strip()],
        },
        "key_concepts": concepts,
        "revision_checklist": checklist,
    }


def normalize_beginner_guide(data: dict) -> dict:
    """Ensure beginner mode JSON conforms to expected UI schema."""
    explanation = data.get("simplified_explanation")
    if not isinstance(explanation, dict):
        explanation = {}

    steps = []
    for idx, step in enumerate(data.get("how_it_works") or [], start=1):
        if not isinstance(step, dict):
            continue
        steps.append({
            "label": str(step.get("label") or f"Step {idx}"),
            "title": str(step.get("title") or "Learning step"),
            "description": str(step.get("description") or ""),
        })

    examples = []
    for ex in data.get("examples") or []:
        if not isinstance(ex, dict):
            continue
        examples.append({
            "title": str(ex.get("title") or "Example"),
            "description": str(ex.get("description") or ""),
        })

    raw_minutes = data.get("estimated_learning_minutes", 12)
    try:
        minutes = max(1, int(raw_minutes))
    except (TypeError, ValueError):
        minutes = 12

    return {
        "topic": str(data.get("topic") or "Study Material"),
        "learning_level": str(data.get("learning_level") or "Beginner"),
        "estimated_learning_minutes": minutes,
        "difficulty": str(data.get("difficulty") or "Easy -> Medium"),
        "simplified_explanation": {
            "title": str(explanation.get("title") or "What is this topic?"),
            "paragraphs": [str(p) for p in (explanation.get("paragraphs") or []) if str(p).strip()],
            "analogy": str(explanation.get("analogy") or ""),
        },
        "how_it_works": steps,
        "examples": examples,
        "takeaways": [str(t) for t in (data.get("takeaways") or []) if str(t).strip()],
        "learned": [str(item) for item in (data.get("learned") or []) if str(item).strip()],
    }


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
