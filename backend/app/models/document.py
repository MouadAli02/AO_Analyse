"""Modèle SQLAlchemy pour Document."""
from datetime import datetime
from typing import TYPE_CHECKING, Optional
from sqlalchemy import String, BigInteger, DateTime, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
import uuid

from app.database import Base

if TYPE_CHECKING:
    from app.models.ao import AppelOffre


class Document(Base):
    """Modèle pour les documents uploadés."""
    
    __tablename__ = "documents"
    
    # Clé primaire
    id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )
    
    # Relation AO
    appel_offre_id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        ForeignKey("appel_offres.id", ondelete="CASCADE"),
        index=True
    )
    
    # Informations fichier
    filename: Mapped[str] = mapped_column(String(255))
    original_filename: Mapped[str] = mapped_column(String(255))
    filepath: Mapped[str] = mapped_column(String(500))
    mime_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    checksum_sha256: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    
    # Classification
    document_type: Mapped[Optional[str]] = mapped_column(
        String(50), nullable=True
    )
    
    # Métadonnées
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    
    # Relations
    appel_offre: Mapped["AppelOffre"] = relationship(
        "AppelOffre", back_populates="documents"
    )
    
    def __repr__(self) -> str:
        return f"<Document(id={self.id}, filename={self.filename})>"


# Index composé pour recherche rapide
Index(
    "idx_document_ao_type",
    Document.appel_offre_id,
    Document.document_type
)
