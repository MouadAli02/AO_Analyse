import io
import logging
from pdf2image import convert_from_path
from google.cloud import vision
from google.cloud.vision_v1 import types
import numpy as np

class GoogleVisionOCREngine:
    """
    OCREngine utilisant Google Cloud Vision API.
    Nécessite la configuration de GOOGLE_APPLICATION_CREDENTIALS.
    """
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        self.client = vision.ImageAnnotatorClient()

    def extract_text(self, pdf_path: str) -> str:
        pages = convert_from_path(pdf_path, dpi=200)
        full_text = []
        self.logger.info(f"Début Google Vision OCR sur {len(pages)} pages pour {pdf_path}")
        nb_pages_traitees = 0
        for i, page in enumerate(pages, start=1):
            try:
                img_byte_arr = io.BytesIO()
                page.save(img_byte_arr, format='PNG')
                content = img_byte_arr.getvalue()
                image = vision.Image(content=content)
                response = self.client.text_detection(image=image)
                texts = response.text_annotations
                page_text = texts[0].description if texts else ""
                full_text.append(page_text)
                nb_pages_traitees += 1
                self.logger.info(f"Fin Google Vision OCR page {i}/{len(pages)} — texte {len(page_text)} chars")
            except Exception as e:
                self.logger.error(f"Erreur Google Vision OCR page {i}: {e}")
        self.logger.info(f"Nombre total de pages traitées par Google Vision OCR pour {pdf_path} : {nb_pages_traitees}")
        return "\n".join(full_text)

__all__ = ["GoogleVisionOCREngine"]
