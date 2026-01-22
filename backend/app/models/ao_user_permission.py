"""Modèle pour les permissions utilisateur sur les Appels d'Offre."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid

from app.database import Base


class AOUserPermission(Base):
    """
    Modèle pour gérer les permissions d'accès aux AO par utilisateur.
    
    Chaque ligne représente l'affectation d'un utilisateur à un AO
    avec des permissions granulaires sur les différentes enveloppes.
    """
    
    __tablename__ = "ao_user_permissions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    
    # Relations
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    # ao_id doit correspondre au type de appel_offres.id qui est UUID(as_uuid=False) - stocké comme string
    ao_id = Column(UUID(as_uuid=False), ForeignKey("appel_offres.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Permissions granulaires par enveloppe
    can_view = Column(Boolean, default=True, nullable=False)  # Peut voir l'AO
    can_edit_administrative = Column(Boolean, default=False, nullable=False)  # Peut modifier l'enveloppe administrative
    can_edit_technique = Column(Boolean, default=False, nullable=False)  # Peut modifier l'enveloppe technique
    can_edit_financiere = Column(Boolean, default=False, nullable=False)  # Peut modifier l'enveloppe financière
    can_view_documents = Column(Boolean, default=True, nullable=False)  # Peut voir les documents
    can_upload_documents = Column(Boolean, default=False, nullable=False)  # Peut uploader des documents
    can_delete_documents = Column(Boolean, default=False, nullable=False)  # Peut supprimer des documents
    
    # Permissions additionnelles
    can_change_status = Column(Boolean, default=False, nullable=False)  # Peut changer le statut business
    can_export = Column(Boolean, default=True, nullable=False)  # Peut exporter les données
    
    # Métadonnées JSON pour permissions personnalisées futures
    custom_permissions = Column(JSONB, nullable=True)
    
    # Audit
    granted_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)  # Admin qui a donné la permission
    granted_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    revoked_at = Column(DateTime, nullable=True)  # Si non null, permission révoquée
    
    # Notes de l'admin
    notes = Column(String(500), nullable=True)
    
    # Relations
    user = relationship("User", foreign_keys=[user_id], backref="ao_permissions")
    ao = relationship("AppelOffre", backref="user_permissions")
    granted_by_user = relationship("User", foreign_keys=[granted_by])
    
    # Contrainte d'unicité : un utilisateur ne peut avoir qu'une seule permission par AO
    __table_args__ = (
        UniqueConstraint('user_id', 'ao_id', name='uq_user_ao'),
    )

    def __repr__(self):
        return f"<AOUserPermission user={self.user_id} ao={self.ao_id}>"
    
    def is_active(self) -> bool:
        """Vérifie si la permission est active (non révoquée)."""
        return self.revoked_at is None
    
    def has_any_edit_permission(self) -> bool:
        """Vérifie si l'utilisateur a au moins une permission d'édition."""
        return (
            self.can_edit_administrative or 
            self.can_edit_technique or 
            self.can_edit_financiere
        )
