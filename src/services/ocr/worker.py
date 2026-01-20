from pathlib import Path
from src.infrastructure.filesystem import compute_file_hash
from src.services.ocr.engine import OCREngine
from src.services.ocr.engine2_0 import EasyOCREngine

CACHE_DIR = Path(".ocr_cache")
CACHE_DIR.mkdir(exist_ok=True)



def ocr_worker(file_path: str) -> str:
    """
    Extrait le texte d'un document (PDF, Word, Excel, CSV)
    Utilise un système de cache basé sur le hash du fichier
    """
    import logging
    logger = logging.getLogger(__name__)
    doc = Path(file_path)

    # 🔑 Hash du fichier
    file_hash = compute_file_hash(doc)
    cache_file = CACHE_DIR / f"{file_hash}.txt"

    # ✅ Extraction déjà faite → on lit le cache
    if cache_file.exists():
        logger.info(f"Lecture du cache pour le document : {doc.name}")
        return cache_file.read_text(encoding="utf-8")

    logger.info(f"Début extraction de texte pour le document : {doc.name}")
    
    # Utiliser l'extracteur générique
    text = DocumentExtractor.extract_text(str(doc))

    # 💾 Cache
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(text, encoding="utf-8")
    logger.info(f"Fin extraction pour le document : {doc.name}")
    return text
