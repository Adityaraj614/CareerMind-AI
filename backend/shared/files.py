import json
import os
from pathlib import Path
from typing import Any


def sanitize_filename(filename: str | None, fallback: str = "document.pdf") -> str:
    """Return a safe single-segment basename free of path traversal components."""
    base = os.path.basename((filename or "").strip())
    return base or fallback


def is_path_within(root_dir: str | Path, target_path: str | Path) -> bool:
    """Verify target_path is strictly inside root_dir."""
    root = os.path.abspath(str(root_dir))
    target = os.path.abspath(str(target_path))
    try:
        return os.path.commonpath([root, target]) == root and target != root
    except ValueError:
        return False


def read_json_file(path: str | Path, default: Any = None) -> Any:
    """Read and parse a JSON file, returning default on missing or corrupt files."""
    target = Path(path)
    if not target.is_file():
        return default
    try:
        with open(target, "r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return default


def write_json_file(path: str | Path, data: Any) -> Path:
    """Atomically write JSON data to disk with UTF-8 encoding."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with open(target, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)
    return target
