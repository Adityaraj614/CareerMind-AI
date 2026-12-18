import logging
import threading

import numpy as np

from core.ai.exceptions import EmbeddingError
from core.config import settings

logger = logging.getLogger("careermind.core.embeddings")


class EmbeddingService:
    """Lazy, thread-safe embedding generator with GPU auto-detection and CPU fallback."""

    def __init__(
        self,
        model_name: str | None = None,
        preferred_device: str | None = None,
    ):
        self.model_name = model_name or settings.embedding_model_name
        self.preferred_device = (preferred_device or settings.embedding_device or "auto").strip().lower()
        self._lock = threading.Lock()
        self._model = None
        self._active_device: str | None = None

    def resolve_device(self) -> str:
        """Determine compute device ('cuda' or 'cpu') safely without crashing if torch is absent."""
        if self.preferred_device == "cpu":
            return "cpu"

        try:
            import torch

            if torch.cuda.is_available():
                return "cuda"
            if self.preferred_device == "cuda":
                logger.warning("EMBEDDING_DEVICE=cuda requested, but CUDA is unavailable. Falling back to CPU.")
            return "cpu"
        except Exception as exc:
            logger.warning("PyTorch CUDA detection failed (%s). Falling back to CPU.", exc)
            return "cpu"

    def get_device(self) -> str:
        if self._active_device is None:
            self._active_device = self.resolve_device()
        return self._active_device

    def get_model(self, force_cpu: bool = False):
        """Lazily load and cache the SentenceTransformer model."""
        with self._lock:
            if self._model is not None and not force_cpu:
                return self._model

            try:
                from sentence_transformers import SentenceTransformer
            except ImportError as exc:
                raise EmbeddingError("sentence-transformers dependency is not installed.") from exc

            target_device = "cpu" if force_cpu else self.resolve_device()
            try:
                logger.info("Loading embedding model %s on device=%s", self.model_name, target_device)
                self._model = SentenceTransformer(self.model_name, device=target_device)
                self._active_device = target_device
            except Exception as exc:
                if target_device != "cpu":
                    logger.warning(
                        "Failed to load embedding model on %s (%s). Retrying on CPU.",
                        target_device,
                        exc,
                    )
                    self._model = SentenceTransformer(self.model_name, device="cpu")
                    self._active_device = "cpu"
                else:
                    raise EmbeddingError(f"Unable to initialize embedding model: {exc}") from exc

            return self._model

    def encode(self, texts: list[str]) -> np.ndarray:
        """Encode texts into float32 embeddings with runtime CUDA-to-CPU fallback."""
        if not texts:
            return np.empty((0, 0), dtype="float32")

        model = self.get_model()
        try:
            embeddings = model.encode(list(texts))
        except RuntimeError as exc:
            if self.get_device() != "cpu":
                logger.warning("CUDA encoding failed (%s). Falling back to CPU.", exc)
                model = self.get_model(force_cpu=True)
                embeddings = model.encode(list(texts))
            else:
                raise EmbeddingError(f"Embedding generation failed: {exc}") from exc

        return np.asarray(embeddings, dtype="float32")


_default_embedding_service: EmbeddingService | None = None


def get_embedding_service() -> EmbeddingService:
    global _default_embedding_service
    if _default_embedding_service is None:
        _default_embedding_service = EmbeddingService()
    return _default_embedding_service


def set_embedding_service(service: EmbeddingService | None) -> None:
    global _default_embedding_service
    _default_embedding_service = service
