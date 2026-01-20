"""Schémas Pydantic pour Appel d'Offre - Validation stricte JSON OCR."""
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, field_validator


# ============================================================================
# SCHÉMAS VALIDATION JSON OCR (correspond au prompt du watcher)
# ============================================================================

class DateHeureInfo(BaseModel):
    """Date et heure structurées."""
    date: Optional[str] = None  # Format ISO: YYYY-MM-DD
    heure: Optional[str] = None  # Format: HH:MM:SS


class InformationsGenerales(BaseModel):
    """Informations générales de l'AO."""
    client: Optional[str] = None
    numero_ao: Optional[str] = None
    objet: Optional[str] = None
    mode_passation: Optional[str] = None
    type_ao: Optional[str] = None
    type_contrat: Optional[str] = None
    secteur_activite: Optional[str] = None
    duree_execution: Optional[str] = None
    dates: Dict[str, DateHeureInfo] = Field(default_factory=dict)
    
    @field_validator("dates", mode="before")
    @classmethod
    def validate_dates(cls, v):
        """Valide et normalise les dates."""
        if not v:
            return {}
        # Convertit les dict en DateHeureInfo si nécessaire
        normalized = {}
        for key, value in v.items():
            if isinstance(value, dict):
                normalized[key] = DateHeureInfo(**value)
            else:
                normalized[key] = value
        return normalized


class CautionnementInfo(BaseModel):
    """Information sur cautionnement."""
    exige: Optional[bool] = None
    montant: Optional[float] = None
    pourcentage: Optional[float] = None


class ConditionsFinancieres(BaseModel):
    """Conditions financières."""
    cautionnement_provisoire: Optional[CautionnementInfo] = None
    cautionnement_definitif: Optional[CautionnementInfo] = None


class DocumentRequis(BaseModel):
    """Document requis."""
    document: Optional[str] = None
    exigence_descriptive: Optional[str] = None
    applicabilite: Optional[str] = None  # "par_concurrent" (Commun) ou "par_lot" (Lot X)
    eliminatoire: Optional[bool] = None
    reference: Optional[str] = None


class VisiteLieux(BaseModel):
    """Visite des lieux."""
    obligatoire: Optional[bool] = None
    date: Optional[str] = None
    lieu_rdv: Optional[str] = None
    sanction_non_participation: Optional[str] = None
    documents_requis: List[DocumentRequis] = Field(default_factory=list)


class DossierAdministratif(BaseModel):
    """Dossier administratif."""
    documents_requis: List[DocumentRequis] = Field(default_factory=list)


class DossierTechnique(BaseModel):
    """Dossier technique (qualification)."""
    documents_requis: List[DocumentRequis] = Field(default_factory=list)


class Enveloppe1(BaseModel):
    """Enveloppe 1: Administratif + Technique."""
    dossier_administratif: Optional[DossierAdministratif] = None
    dossier_technique_qualification_env1: Optional[DossierTechnique] = None


class OffreFinanciere(BaseModel):
    """Offre financière."""
    documents_requis: List[DocumentRequis] = Field(default_factory=list)


class Enveloppe2(BaseModel):
    """Enveloppe 2: Offre financière."""
    offre_financiere: Optional[OffreFinanciere] = None


class ProfilExige(BaseModel):
    """Profil d'équipe exigé."""
    profil: Optional[str] = None
    nombre: Optional[int] = None
    formation: Optional[str] = None
    experience: Optional[str] = None
    certifications_obligatoires: List[str] = Field(default_factory=list)


class EquipeProjet(BaseModel):
    """Équipe projet requise."""
    profils_exiges: List[ProfilExige] = Field(default_factory=list)
    documents_equipe: List[DocumentRequis] = Field(default_factory=list)


class OffreTechnique(BaseModel):
    """Offre technique (méthodologie)."""
    documents_requis: List[DocumentRequis] = Field(default_factory=list)


class Enveloppe3(BaseModel):
    """Enveloppe 3: Offre technique + Équipe."""
    offre_technique: Optional[OffreTechnique] = None
    equipe_projet: Optional[EquipeProjet] = None


class DocumentConcerne(BaseModel):
    """Document concerné par le dépôt physique."""
    nom: Optional[str] = None
    exigence_descriptive: Optional[str] = None
    reference: Optional[str] = None


class DepotPhysique(BaseModel):
    """Dépôt physique de documents."""
    requis: Optional[bool] = None
    documents_concernes: List[DocumentConcerne] = Field(default_factory=list)
    lieu_depot: Optional[str] = None
    date_limite_depot: Optional[str] = None


class Delais(BaseModel):
    """Délais."""
    delai_execution: Optional[str] = None
    delai_validite_offres: Optional[str | int] = None
    
    @field_validator("delai_execution", "delai_validite_offres", mode="before")
    @classmethod
    def convert_delai_to_string(cls, v):
        """Convert int to string if needed."""
        if v is not None and isinstance(v, int):
            return str(v)
        return v


class CritereJugement(BaseModel):
    """Critère de jugement individuel."""
    intitule: Optional[str] = None
    note_max: Optional[float] = None


class EvaluationTechnique(BaseModel):
    """Évaluation technique."""
    requise: Optional[bool] = None
    note_max: Optional[float] = None
    criteres: List[CritereJugement] = Field(default_factory=list)


class EvaluationFinanciere(BaseModel):
    """Évaluation financière."""
    requise: Optional[bool] = None
    mode_evaluation: Optional[str] = None


class CriteresJugement(BaseModel):
    """Critères de jugement."""
    evaluation_technique: Optional[EvaluationTechnique] = None
    evaluation_financiere: Optional[EvaluationFinanciere] = None


class ExtractionOCRSchema(BaseModel):
    """
    Schéma STRICT de validation du JSON généré par le watcher OCR-IA.
    
    Ce schéma DOIT correspondre exactement au prompt du watcher.
    """
    informations_generales: Optional[InformationsGenerales] = None
    conditions_financieres: Optional[ConditionsFinancieres] = None
    visite_lieux: Optional[VisiteLieux] = None
    enveloppe_1: Optional[Enveloppe1] = None
    enveloppe_2: Optional[Enveloppe2] = None
    enveloppe_3: Optional[Enveloppe3] = None
    documentation_technique_depot_physique: Optional[DepotPhysique] = None
    delais: Optional[Delais] = None
    criteres_jugement: Optional[CriteresJugement] = None
    clauses_eliminatoires: List[str] = Field(default_factory=list)
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "informations_generales": {
                    "client": "Ministère de l'Éducation",
                    "numero_ao": "AO-2026-001",
                    "objet": "Fourniture de matériel informatique",
                    "dates": {
                        "publication": {"date": "2026-01-15", "heure": "10:00:00"},
                        "remise_plis": {"date": "2026-02-15", "heure": "14:00:00"}
                    }
                }
            }
        }
    }


# ============================================================================
# SCHÉMAS RÉPONSE API
# ============================================================================

class ExtractionOCRResponse(BaseModel):
    """Réponse API pour extraction OCR."""
    id: str
    appel_offre_id: str
    raw_json: Dict[str, Any]
    extracted_at: datetime
    ocr_version: Optional[str] = None
    llm_model: Optional[str] = None
    confidence_score: Optional[float] = None
    validation_errors: Optional[Dict[str, Any]] = None
    
    model_config = {"from_attributes": True}


class ExtractionOCRCreate(BaseModel):
    """Schéma pour créer une extraction OCR."""
    appel_offre_id: str
    raw_json: ExtractionOCRSchema
    ocr_version: Optional[str] = None
    llm_model: Optional[str] = None
    confidence_score: Optional[float] = None
