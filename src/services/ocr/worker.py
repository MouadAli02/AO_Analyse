from pathlib import Path
from src.infrastructure.filesystem import compute_file_hash
from src.services.ocr.engine import OCREngine
# Pour EasyOCR
from src.services.ocr.engine2_0 import EasyOCREngine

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

    # # Pour PaddleOCR
    #engine = OCREngine()
     # Pour EasyOCR
#from src.services.ocr.engine2_0 import EasyOCREngine
    engine = EasyOCREngine()
    text = engine.extract_text(str(pdf))

   

    # 💾 Cache
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(text, encoding="utf-8")
    return text
