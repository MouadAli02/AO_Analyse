import logging
from pdf2image import convert_from_path
import numpy as np
import easyocr


class EasyOCREngine:
    """OCREngine alternatif utilisant EasyOCR.

    Méthodes:
    - extract_text(pdf_path: str) -> str: retourne le texte extrait de toutes
      les pages du PDF concaténé.
    """

    def __init__(self, langs=('fr', 'en'), gpu=False, recog_threshold: float = 0.5):
        self.logger = logging.getLogger(__name__)
        self.reader = easyocr.Reader(list(langs), gpu=gpu)
        self.recog_threshold = recog_threshold

    def extract_text(self, pdf_path: str) -> str:
        """Extrait le texte d'un PDF donné en retournant une chaîne.

        Le PDF est converti en images avec `pdf2image` puis analysé page par
        page par EasyOCR. Les éléments avec une confiance inférieure à
        `recog_threshold` sont filtrés.
        """
        pages = convert_from_path(pdf_path, dpi=200)
        full_text = []

        self.logger.info(f"Début EasyOCR sur {len(pages)} pages pour {pdf_path}")
        nb_pages_traitees = 0
        for i, page in enumerate(pages, start=1):
            try:
                img = np.array(page)
                results = self.reader.readtext(img)
                page_text_parts = []
                for bbox, text, conf in results:
                    try:
                        score = float(conf)
                    except Exception:
                        # easyocr peut renvoyer None ou str
                        try:
                            score = float(str(conf))
                        except Exception:
                            score = 0.0

                    if score >= self.recog_threshold:
                        page_text_parts.append(text)

                page_text = "\n".join(page_text_parts)
                full_text.append(page_text)
                nb_pages_traitees += 1
                self.logger.info(f"Fin EasyOCR page {i}/{len(pages)} — texte {len(page_text)} chars")
            except Exception as e:
                self.logger.error(f"Erreur EasyOCR page {i}: {e}")
        self.logger.info(f"Nombre total de pages traitées par EasyOCR pour {pdf_path} : {nb_pages_traitees}")

        return "\n\n".join(full_text)


__all__ = ["EasyOCREngine"]
