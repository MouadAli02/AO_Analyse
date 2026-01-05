"""Modèles SQLAlchemy pour Extraction OCR et Données Métier."""
from datetime import datetime, date
from typing import TYPE_CHECKING, Optional, Any, Dict
from sqlalchemy import (
    String, DateTime, Float, ForeignKey, Text, DECIMAL, Boolean
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
import uuid

from app.database import Base

if TYPE_CHECKING:
    from app.models.ao import AppelOffre


class ExtractionOCR(Base):
    """Modèle pour l'extraction OCR brute (JSON validé)."""
    
    __tablename__ = "extractions_ocr"
    
    # Clé primaire
    id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )
    
    # Relation AO (1-to-1)
    appel_offre_id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        ForeignKey("appel_offres.id", ondelete="CASCADE"),
        unique=True,
        index=True
    )
    
    # JSON brut du watcher (validé par Pydantic)
    raw_json: Mapped[Dict[str, Any]] = mapped_column(JSONB)
    
    # Métadonnées extraction
    extracted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    ocr_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    llm_model: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # Qualité
    confidence_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    validation_errors: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    
    # Relations
    appel_offre: Mapped["AppelOffre"] = relationship(
        "AppelOffre", back_populates="extraction"
    )
    
    def __repr__(self) -> str:
        return f"<ExtractionOCR(id={self.id}, ao_id={self.appel_offre_id})>"


class DonneesMetier(Base):
    """Modèle pour les données métier structurées."""
    
    __tablename__ = "donnees_metier"
    
    # Clé primaire
    id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )
    
    # Relation AO (1-to-1)
    appel_offre_id: Mapped[str] = mapped_column(
        UUID(as_uuid=False),
        ForeignKey("appel_offres.id", ondelete="CASCADE"),
        unique=True,
        index=True
    )
    
    # Informations générales
    client: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    numero_ao: Mapped[Optional[str]] = mapped_column(
        String(100), nullable=True, index=True
    )
    objet: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    mode_passation: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    type_ao: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    type_contrat: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    secteur_activite: Mapped[Optional[str]] = mapped_column(
        String(200), nullable=True
    )
    duree_execution: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    
    # Dates importantes
    date_publication: Mapped[Optional[date]] = mapped_column(nullable=True)
    heure_publication: Mapped[Optional[str]] = mapped_column(
        String(10), nullable=True
    )
    date_remise_plis: Mapped[Optional[date]] = mapped_column(
        nullable=True, index=True
    )
    heure_remise_plis: Mapped[Optional[str]] = mapped_column(
        String(10), nullable=True
    )
    date_ouverture: Mapped[Optional[date]] = mapped_column(nullable=True)
    heure_ouverture: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    
    # Conditions financières
    cautionnement_provisoire_exige: Mapped[Optional[bool]] = mapped_column(
        Boolean, nullable=True
    )
    cautionnement_provisoire_montant: Mapped[Optional[float]] = mapped_column(
        DECIMAL(15, 2), nullable=True
    )
    cautionnement_definitif_exige: Mapped[Optional[bool]] = mapped_column(
        Boolean, nullable=True
    )
    cautionnement_definitif_pourcentage: Mapped[Optional[float]] = mapped_column(
        DECIMAL(5, 2), nullable=True
    )
    
    # Visite des lieux
    visite_obligatoire: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    visite_date: Mapped[Optional[date]] = mapped_column(nullable=True)
    visite_lieu: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    visite_sanction: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Délais
    delai_execution: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    delai_validite_offres: Mapped[Optional[str]] = mapped_column(
        String(200), nullable=True
    )
    
    # Évaluation
    evaluation_technique_requise: Mapped[Optional[bool]] = mapped_column(
        Boolean, nullable=True
    )
    evaluation_technique_note_max: Mapped[Optional[float]] = mapped_column(
        Float, nullable=True
    )
    evaluation_financiere_requise: Mapped[Optional[bool]] = mapped_column(
        Boolean, nullable=True
    )
    evaluation_financiere_mode: Mapped[Optional[str]] = mapped_column(
        String(200), nullable=True
    )
    
    # Données structurées complexes (JSONB)
    documents_requis: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    enveloppes: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    profils_exiges: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    criteres_jugement: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    clauses_eliminatoires: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    
    # JSON complet des données (pour compatibilité frontend)
    json_data: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    
    # Métadonnées
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    
    # Relations
    appel_offre: Mapped["AppelOffre"] = relationship(
        "AppelOffre", back_populates="donnees_metier"
    )
    
    def __repr__(self) -> str:
        return f"<DonneesMetier(id={self.id}, numero_ao={self.numero_ao})>"
