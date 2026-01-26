import os
from src.services.ocr.engine import OCREngine

def test_paddle_ocr():
    # Force l'utilisation de PaddleOCR
    os.environ["OCR_ENGINE"] = "paddle"
    engine = OCREngine()
    # Utiliser un petit PDF de test (à adapter selon vos fichiers)
    test_pdf = "agent/data/input/test_paddle.pdf"
    if not os.path.exists(test_pdf):
        print(f"Fichier de test introuvable: {test_pdf}")
        return
    text = engine.extract_text(test_pdf)
    print("Texte extrait:")
    print(text[:500])

if __name__ == "__main__":
    test_paddle_ocr()
