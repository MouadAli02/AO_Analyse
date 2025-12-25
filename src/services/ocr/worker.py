from .engine import OCREngine


def ocr_worker(pdf_path: str) -> str:
    engine = OCREngine()
    return engine.extract_text(pdf_path)
