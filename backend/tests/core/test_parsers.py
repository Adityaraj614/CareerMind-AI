import pytest

from core.ai.exceptions import ResponseParseError
from core.ai.parsers import parse_json_response, truncate_context
from core.ai.prompts import format_chat_history
from shared.exceptions import PDFProcessingError
from shared.export import export_text_to_pdf
from shared.pdf import clean_text, extract_text_from_pdf


def test_parse_json_response_strips_fences_and_validates():
    fenced = '```json\n{"topic": "Neural Nets", "count": 3}\n```'
    assert parse_json_response(fenced)["topic"] == "Neural Nets"

    with pytest.raises(ResponseParseError):
        parse_json_response("not json at all")


def test_truncate_context_and_format_chat_history():
    long_text = "Sentence one. " * 200
    truncated = truncate_context(long_text, max_chars=120)
    assert len(truncated) <= 120

    history = [
        {"role": "user", "content": "Q1"},
        {"role": "assistant", "content": "A1"},
        {"role": "system", "content": "ignored"},
        {"role": "user", "content": "Q2"},
    ]
    formatted = format_chat_history(history, max_turns=2)
    assert [m.to_dict() for m in formatted] == [
        {"role": "user", "content": "Q1"},
        {"role": "assistant", "content": "A1"},
        {"role": "user", "content": "Q2"},
    ]


def test_shared_pdf_extraction_and_cleaning(tmp_path, sample_pdf_bytes):
    pdf_file = tmp_path / "sample.pdf"
    pdf_file.write_bytes(sample_pdf_bytes)

    extracted = extract_text_from_pdf(pdf_file)
    assert "Neural networks" in extracted

    raw = "Deep learn-\ning\x00   is   powerful.\r\n\r\nSecond   paragraph\t\there."
    cleaned = clean_text(raw)
    assert "\x00" not in cleaned
    assert "Deep learning is powerful." in cleaned
    assert "\n\nSecond paragraph here." in cleaned

    empty_file = tmp_path / "empty.pdf"
    empty_file.write_bytes(b"")
    with pytest.raises(PDFProcessingError, match="empty"):
        extract_text_from_pdf(empty_file)

    corrupt_file = tmp_path / "corrupt.pdf"
    corrupt_file.write_bytes(b"%PDF-1.4\ncorrupted-binary")
    with pytest.raises(PDFProcessingError, match="Unable to read PDF"):
        extract_text_from_pdf(corrupt_file)

    pdf_out = tmp_path / "exports" / "sample_export.pdf"
    result_path = export_text_to_pdf("Line 1\nLine 2", pdf_out, title="Test Notes")
    assert result_path.is_file()
    assert result_path.read_bytes().startswith(b"%PDF-")
