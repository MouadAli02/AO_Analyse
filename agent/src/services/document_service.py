from domain.models import Document
from domain.enums import ProcessingStatus


def detect_document_type(filename: str):
    name = filename.lower()
    if "rc" in name:
        return "rc"
    if "cps" in name:
        return "cps"
    if "avis" in name:
        return "avis"
    return "unknown"
