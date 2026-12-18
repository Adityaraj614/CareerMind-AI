import subprocess
import sys

import numpy as np

from core.ai.embeddings import EmbeddingService


def test_embedding_service_lazy_import_does_not_load_torch():
    code = (
        "import sys; sys.path.insert(0, 'backend'); "
        "import app; "
        "assert 'torch' not in sys.modules, 'torch loaded eagerly'; "
        "assert 'sentence_transformers' not in sys.modules, 'sentence_transformers loaded eagerly'"
    )
    result = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=False)
    assert result.returncode == 0, result.stderr


def test_embedding_service_gpu_to_cpu_fallback(monkeypatch):
    calls = []

    class FakeModel:
        def __init__(self, device):
            self.device = device

        def encode(self, texts):
            calls.append(self.device)
            if self.device == "cuda":
                raise RuntimeError("CUDA out of memory")
            return np.ones((len(texts), 8), dtype="float32")

    service = EmbeddingService(preferred_device="cuda")
    service._active_device = "cuda"
    monkeypatch.setattr(service, "get_model", lambda force_cpu=False: FakeModel("cpu" if force_cpu else "cuda"))

    embeddings = service.encode(["chunk one", "chunk two"])
    assert embeddings.shape == (2, 8)
    assert embeddings.dtype == np.float32
    assert calls == ["cuda", "cpu"]
    assert service.encode([]).shape == (0, 0)
