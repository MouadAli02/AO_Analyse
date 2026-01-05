"""Schémas Pydantic pour Données Métier (extraites du JSON OCR)."""
from datetime import datetime, date
from typing import Optional, Dict, Any, List
from pydantic import BaseModel
from decimal import Decimal


class DonneesMetierResponse(BaseModel):
    """Réponse API données métier structurées."""
    id: str
    appel_offre_id: str
    
    # Informations générales
    client: Optional[str] = None
    numero_ao: Optional[str] = None
    objet: Optional[str] = None
    mode_passation: Optional[str] = None
    type_ao: Optional[str] = None
    type_contrat: Optional[str] = None
    secteur_activite: Optional[str] = None
    duree_execution: Optional[str] = None
    
    # Dates
    date_publication: Optional[date] = None
    heure_publication: Optional[str] = None
    date_remise_plis: Optional[date] = None
    heure_remise_plis: Optional[str] = None
    date_ouverture: Optional[date] = None
    heure_ouverture: Optional[str] = None
    
    # Conditions financières
    cautionnement_provisoire_exige: Optional[bool] = None
    cautionnement_provisoire_montant: Optional[Decimal] = None
    cautionnement_definitif_exige: Optional[bool] = None
    cautionnement_definitif_pourcentage: Optional[Decimal] = None
    
    # Visite
    visite_obligatoire: Optional[bool] = None
    visite_date: Optional[date] = None
    visite_lieu: Optional[str] = None
    visite_sanction: Optional[str] = None
    
    # Délais
    delai_execution: Optional[str] = None
    delai_validite_offres: Optional[str] = None
    
    # Évaluation
    evaluation_technique_requise: Optional[bool] = None
    evaluation_technique_note_max: Optional[float] = None
    evaluation_financiere_requise: Optional[bool] = None
    evaluation_financiere_mode: Optional[str] = None
    
    # JSONB
    documents_requis: Optional[Dict[str, Any]] = None
    enveloppes: Optional[Dict[str, Any]] = None
    profils_exiges: Optional[Dict[str, Any]] = None
    criteres_jugement: Optional[Dict[str, Any]] = None
    clauses_eliminatoires: Optional[Dict[str, Any]] = None
    
    # Métadonnées
    created_at: datetime
    updated_at: datetime
    
    model_config = {"from_attributes": True}


class DonneesMetierCreate(BaseModel):
    """Schéma pour créer des données métier."""
    appel_offre_id: str
    client: Optional[str] = None
    numero_ao: Optional[str] = None
    objet: Optional[str] = None
    # ... autres champs selon besoin
    documents_requis: Optional[Dict[str, Any]] = None
    enveloppes: Optional[Dict[str, Any]] = None
