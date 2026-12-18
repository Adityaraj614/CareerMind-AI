from pydantic import BaseModel, Field


class ResumeUploadResponse(BaseModel):
    message: str
    filename: str


class ResumeMatchRequest(BaseModel):
    resume_text: str = Field(..., min_length=1)
    job_description: str = Field(..., min_length=1)


class ResumeMatchResponse(BaseModel):
    implemented: bool = False
    score: int
    summary: str
    missing_keywords: list[str]
