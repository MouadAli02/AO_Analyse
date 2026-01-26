
import numpy as np
from pdf2image import convert_from_path



class OCREngine:
    def __init__(self):
        # Import PaddleOCR seulement si la classe est instanciée
        from paddleocr import PaddleOCR
        self.ocr = PaddleOCR(use_textline_orientation=True, lang="fr")

    def extract_text(self, pdf_path: str) -> str:
        import logging
        logger = logging.getLogger(__name__)
        pages = convert_from_path(pdf_path, dpi=200)
        full_text = ""

        logger.info(f"Début OCR sur {len(pages)} pages pour le fichier : {pdf_path}")
        nb_pages_traitees = 0
        for i, page in enumerate(pages, start=1):
            logger.info(f"OCR page {i}/{len(pages)}...")
            img = np.array(page)
            try:
                result = self.ocr.predict(img)
                page_text = ""

                if result:
                    rec = result[0]
                    for txt, score in zip(rec["rec_texts"], rec["rec_scores"]):
                        if score > 0.6:
                            page_text += txt + "\n"
                nb_pages_traitees += 1
                logger.info(f"Fin OCR page {i}/{len(pages)}. Longueur texte : {len(page_text)}")
            except Exception as e:
                logger.error(f"Erreur OCR page {i}: {e}")
                page_text = ""

            full_text += f"\n--- PAGE {i} ---\n{page_text}"

        logger.info(f"Nombre total de pages traitées par OCR pour {pdf_path} : {nb_pages_traitees}")
        logger.info("OCR terminé pour toutes les pages.")
        return full_text
