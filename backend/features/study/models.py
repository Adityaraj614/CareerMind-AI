from dataclasses import dataclass


@dataclass(frozen=True)
class SourceCitation:
    document: str
    section: str
    chunk: str | None = None
    preview: str = ""

    def to_dict(self) -> dict:
        return {
            "document": self.document,
            "section": self.section,
            "chunk": self.chunk,
            "preview": self.preview,
        }
