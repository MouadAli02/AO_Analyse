import json
from pathlib import Path
import hashlib

def ensure_dir(path: Path):
    path.mkdir(parents=True, exist_ok=True)


def save_text(path: Path, content: str):
    ensure_dir(path.parent)
    path.write_text(content, encoding="utf-8")


def save_json(path: Path, data: dict):
    ensure_dir(path.parent)
    path.write_text(
        json.dumps(data, indent=2, ensure_ascii=False),
        encoding="utf-8"
    )


def compute_file_hash(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()

def save_raw(path, content: str):
    ensure_dir(path.parent)
    path.write_text(content, encoding="utf-8")
