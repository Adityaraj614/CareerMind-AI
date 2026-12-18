from pydantic import BaseModel, Field


class SessionRequest(BaseModel):
    session_id: str = Field(..., min_length=1)


class AskQuestionRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=4000)
    session_id: str = Field(..., min_length=1)


class StudyUploadResponse(BaseModel):
    message: str
    filename: str
    chunk_count: int
    preview: str
    mode: str
    strategy: str
    embedding_dimension: int
    session_id: str


class AskQuestionResponse(BaseModel):
    answer: str
    sources: list[dict]
