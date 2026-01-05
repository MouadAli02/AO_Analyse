"""Modèle SQLAlchemy pour Audit Log."""
from datetime import datetime
from typing import TYPE_CHECKING, Optional, Any, Dict
from sqlalchemy import String, Integer, DateTime, ForeignKey, Text, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
import uuid

from app.database import Base

if TYPE_CHECKING:
    from app.models.ao import AppelOffre


class AuditLog(Base):
    """Modèle pour l'audit trail complet."""
    
    __tablename__ = "audit_logs"
    
    # Clé primaire
    id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )
    
    # Relation AO (optionnelle)
    appel_offre_id: Mapped[Optional[str]] = mapped_column(
        UUID(as_uuid=False),
        ForeignKey("appel_offres.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )
    
    # Événement
    action: Mapped[str] = mapped_column(String(100), index=True)
    status_before: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    status_after: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    # Contexte
    user_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Détails
    details: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    stack_trace: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Métriques
    duration_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Timestamp
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    
    # Relations
    appel_offre: Mapped[Optional["AppelOffre"]] = relationship(
        "AppelOffre", back_populates="audit_logs"
    )
    
    def __repr__(self) -> str:
        return f"<AuditLog(id={self.id}, action={self.action})>"


# Index composé pour recherches par AO et action
Index(
    "idx_audit_ao_action",
    AuditLog.appel_offre_id,
    AuditLog.action
)

# Index composé pour recherches temporelles
Index(
    "idx_audit_created_action",
    AuditLog.created_at.desc(),
    AuditLog.action
)
