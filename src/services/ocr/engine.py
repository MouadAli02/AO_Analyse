import numpy as np
from pdf2image import convert_from_path
from paddleocr import PaddleOCR


class OCREngine:
    def __init__(self):
        self.ocr = PaddleOCR(use_textline_orientation=True, lang="fr")

    def extract_text(self, pdf_path: str) -> str:
        pages = convert_from_path(pdf_path, dpi=200)
        full_text = ""

        for i, page in enumerate(pages, start=1):
            img = np.array(page)
            result = self.ocr.predict(img)
            page_text = ""

            if result:
                rec = result[0]
                for txt, score in zip(rec["rec_texts"], rec["rec_scores"]):
                    if score > 0.6:
                        page_text += txt + "\n"

            full_text += f"\n--- PAGE {i} ---\n{page_text}"

        return full_text
