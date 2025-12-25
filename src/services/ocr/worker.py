from pathlib import Path
from src.infrastructure.filesystem import compute_file_hash
from src.services.ocr.engine import ocr_engine

CACHE_DIR = Path(".ocr_cache")
CACHE_DIR.mkdir(exist_ok=True)


def ocr_worker(pdf_path: str) -> str:
    pdf = Path(pdf_path)

    # 🔑 Hash du fichier
    file_hash = compute_file_hash(pdf)
    cache_file = CACHE_DIR / f"{file_hash}.txt"

    # ✅ OCR déjà fait → on lit le cache
    if cache_file.exists():
        return cache_file.read_text(encoding="utf-8")

    # 🐌 OCR réel (une seule fois)
    text = ocr_engine.run(pdf)

    # 💾 Cache
    cache_file.write_text(text, encoding="utf-8")
    return text
