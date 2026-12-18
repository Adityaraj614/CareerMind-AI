from pathlib import Path
from textwrap import wrap


def export_text_to_pdf(
    text: str,
    output_path: str | Path,
    title: str = "CareerMind AI Notes",
) -> Path:
    """Export plain text or markdown content to a formatted PDF file using reportlab."""
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
    except ImportError as exc:
        raise RuntimeError("reportlab is required for PDF export.") from exc

    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)

    c = canvas.Canvas(str(destination), pagesize=letter)
    _page_width, page_height = letter
    margin_x = 50
    y = page_height - 56

    c.setFont("Helvetica-Bold", 14)
    c.drawString(margin_x, y, title[:90])
    y -= 26
    c.setFont("Helvetica", 10)

    for raw_line in (text or "").splitlines():
        wrapped_lines = wrap(raw_line, width=92) or [""]
        for line in wrapped_lines:
            if y < 56:
                c.showPage()
                c.setFont("Helvetica", 10)
                y = page_height - 56
            c.drawString(margin_x, y, line)
            y -= 14

    c.save()
    return destination
