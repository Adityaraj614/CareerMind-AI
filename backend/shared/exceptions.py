class AppError(Exception):
    """Base application exception mapped cleanly to HTTP responses."""

    status_code: int = 500

    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code


class ValidationError(AppError):
    status_code = 400


class NotFoundError(AppError):
    status_code = 404


class PDFProcessingError(ValidationError):
    """Raised when an uploaded PDF cannot be validated or extracted."""


class ExternalServiceError(AppError):
    status_code = 503
