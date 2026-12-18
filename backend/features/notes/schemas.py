from pydantic import BaseModel, Field


class NoteGenerateRequest(BaseModel):
    source_text: str = Field(..., min_length=1)


class NoteGenerateResponse(BaseModel):
    implemented: bool = False
    content: str


class NoteExportRequest(BaseModel):
    title: str = Field(default="CareerMind AI Note", min_length=1, max_length=120)
    content: str = Field(..., min_length=1)
