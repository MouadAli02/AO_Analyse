from enum import Enum


class DocumentType(Enum):
    RC = "rc"
    CPS = "cps"
    AVIS = "avis"
    ANNEXE = "annexe"
    UNKNOWN = "unknown"


class ProcessingStatus(Enum):
    PENDING = "pending"
    OCR_COMPLETED = "ocr_completed"
    OCR_FAILED = "ocr_failed"
    ANALYSIS_COMPLETED = "analysis_completed"
    ERROR = "error"
