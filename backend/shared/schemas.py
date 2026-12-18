from pydantic import BaseModel


class ErrorResponse(BaseModel):
    error: str


class HealthResponse(BaseModel):
    status: str
    environment: str
    storage_backend: str
    embedding_device: str
    llm_configured: bool
