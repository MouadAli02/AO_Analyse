from pathlib import Path
from src.infrastructure.filesystem import compute_file_hash
from src.services.ocr.engine import OCREngine
# Pour EasyOCR
from src.services.ocr.engine2_0 import EasyOCREngine

CACHE_DIR = Path(".ocr_cache")
CACHE_DIR.mkdir(exist_ok=True)



def ocr_worker(pdf_path: str) -> str:
    import logging
    import os
    from dotenv import load_dotenv
    load_dotenv()
    logger = logging.getLogger(__name__)
    pdf = Path(pdf_path)

    # 🔑 Hash du fichier
    file_hash = compute_file_hash(pdf)
    cache_file = CACHE_DIR / f"{file_hash}.txt"

    # ✅ OCR déjà fait → on lit le cache
    if cache_file.exists():
        logger.info(f"Lecture du cache OCR pour le document : {pdf.name}")
        return cache_file.read_text(encoding="utf-8")

    logger.info(f"Début OCR pour le document : {pdf.name}")
    ocr_engine_type = os.getenv("OCR_ENGINE", "paddle").lower()
    
    try:
        if ocr_engine_type == "easyocr":
            gpu_env = os.getenv("EASYOCR_GPU", "false").lower()
            gpu = gpu_env in ["1", "true", "yes"]
            engine = EasyOCREngine(gpu=gpu)
        else:
            engine = OCREngine()
        text = engine.extract_text(str(pdf))
    except Exception as e:
        logger.error(f"❌ Erreur OCR pour {pdf.name}: {e}")
        logger.warning(f"⚠️ Le fichier PDF {pdf.name} est peut-être corrompu ou invalide")
        # Retourner une chaîne vide au lieu de crasher
        text = ""

    # 💾 Cache
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(text, encoding="utf-8")
    
    if text:
        logger.info(f"✅ Fin OCR pour {pdf.name} - {len(text)} caractères extraits")
    else:
        logger.warning(f"⚠️ Aucun texte extrait de {pdf.name}")
    
    return text
