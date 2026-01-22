"""Modèle SQLAlchemy pour Appel d'Offre."""
from datetime import datetime
from typing import List, Optional
from sqlalchemy import (
    String, Integer, BigInteger, DateTime, Boolean, Text, DECIMAL,
    ForeignKey, Index
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
import uuid

from app.database import Base


class AppelOffre(Base):
    """Modèle principal Appel d'Offre."""
    
    __tablename__ = "appel_offres"
    
    # Clé primaire
    id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )
    
    # Identifiants
    ao_number: Mapped[Optional[str]] = mapped_column(
        String(100), unique=True, index=True, nullable=True
    )
    
    # Statut technique (traitement OCR)
    status: Mapped[str] = mapped_column(
        String(50), default="uploaded", index=True
    )
    
    # Statut métier (cycle de vie commercial)
    business_status: Mapped[str] = mapped_column(
        String(50), default="brouillon", index=True
    )
    
    # Métadonnées upload
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    uploaded_by: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    upload_ip: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    
    # Chemins filesystem
    input_path: Mapped[str] = mapped_column(String(500), unique=True)
    output_path: Mapped[Optional[str]] = mapped_column(
        String(500), unique=True, nullable=True
    )
    
    # Timestamps traitement
    processing_started_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    processing_completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    
    # Métriques
    total_documents: Mapped[int] = mapped_column(Integer, default=0)
    total_size_bytes: Mapped[int] = mapped_column(BigInteger, default=0)
    processing_duration_ms: Mapped[Optional[int]] = mapped_column(
        Integer, nullable=True
    )
    
    # Erreurs
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    error_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, default=0)
    
    # Relations
    documents: Mapped[List["Document"]] = relationship(
        "Document", back_populates="appel_offre", cascade="all, delete-orphan"
    )
    extraction: Mapped[Optional["ExtractionOCR"]] = relationship(
        "ExtractionOCR", back_populates="appel_offre", uselist=False,
        cascade="all, delete-orphan"
    )
    donnees_metier: Mapped[Optional["DonneesMetier"]] = relationship(
        "DonneesMetier", back_populates="appel_offre", uselist=False,
        cascade="all, delete-orphan"
    )
    audit_logs: Mapped[List["AuditLog"]] = relationship(
        "AuditLog", back_populates="appel_offre", cascade="all, delete-orphan"
    )
    # Note: user_permissions relationship is defined in AOUserPermission model via backref
    # with cascade delete handled at database level (ondelete="CASCADE")
    
    def __repr__(self) -> str:
        return f"<AppelOffre(id={self.id}, ao_number={self.ao_number}, status={self.status})>"
