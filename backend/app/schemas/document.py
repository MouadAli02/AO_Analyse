"""Schémas Pydantic pour Document."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class DocumentBase(BaseModel):
    """Schéma de base Document."""
    filename: str
    original_filename: str
    document_type: Optional[str] = None


class DocumentCreate(BaseModel):
    """Schéma pour créer un Document."""
    appel_offre_id: str
    filename: str
    original_filename: str
    filepath: str
    mime_type: str
    size_bytes: int
    checksum_sha256: str
    document_type: Optional[str] = None


class DocumentResponse(BaseModel):
    """Schéma de réponse Document."""
    id: str
    appel_offre_id: str
    filename: str
    original_filename: str
    filepath: str
    mime_type: str
    size_bytes: int
    checksum_sha256: str
    document_type: Optional[str] = None
    uploaded_at: datetime
    
    model_config = {"from_attributes": True}


class DocumentUploadResponse(BaseModel):
    """Schéma de réponse après upload."""
    document_id: str
    filename: str
    size_bytes: int
    checksum: str
    uploaded_at: datetime
