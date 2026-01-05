"""Schémas Pydantic pour Appel d'Offre."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator
from enum import Enum


class AOStatus(str, Enum):
    """Statuts possibles d'un AO."""
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    TIMEOUT = "timeout"


class AppelOffreBase(BaseModel):
    """Schéma de base AO."""
    ao_number: Optional[str] = None


class AppelOffreCreate(BaseModel):
    """Schéma pour créer un AO."""
    uploaded_by: Optional[str] = None
    upload_ip: Optional[str] = None


class AppelOffreUpdate(BaseModel):
    """Schéma pour mettre à jour un AO."""
    status: Optional[AOStatus] = None
    ao_number: Optional[str] = None
    output_path: Optional[str] = None
    processing_started_at: Optional[datetime] = None
    processing_completed_at: Optional[datetime] = None
    processing_duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    error_type: Optional[str] = None


class AppelOffreResponse(BaseModel):
    """Schéma de réponse AO complet."""
    id: str
    ao_number: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime
    uploaded_by: Optional[str] = None
    upload_ip: Optional[str] = None
    input_path: str
    output_path: Optional[str] = None
    processing_started_at: Optional[datetime] = None
    processing_completed_at: Optional[datetime] = None
    total_documents: int
    total_size_bytes: int
    processing_duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    error_type: Optional[str] = None
    retry_count: int
    
    model_config = {"from_attributes": True}


class AppelOffreListResponse(BaseModel):
    """Schéma pour liste paginée d'AOs."""
    items: List[AppelOffreResponse]
    total: int
    page: int
    page_size: int
    pages: int


class AppelOffreStatusResponse(BaseModel):
    """Schéma pour le statut seul d'un AO."""
    id: str
    status: str
    created_at: datetime
    processing_started_at: Optional[datetime] = None
    processing_completed_at: Optional[datetime] = None
    processing_duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    
    model_config = {"from_attributes": True}
