from dataclasses import dataclass
from typing import Optional
from .enums import DocumentType, ProcessingStatus


@dataclass
class Document:
    pdf_path: str
    doc_type: DocumentType
    txt_path: Optional[str] = None
    status: ProcessingStatus = ProcessingStatus.PENDING
    error: Optional[str] = None
