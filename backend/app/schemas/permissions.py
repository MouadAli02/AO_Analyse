"""Schémas Pydantic pour les permissions utilisateur sur les AO."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, UUID4
from enum import Enum


class EnvelopeType(str, Enum):
    """Types d'enveloppes modifiables."""
    ADMINISTRATIVE = "administrative"
    TECHNIQUE = "technique"
    FINANCIERE = "financiere"


class AOPermissionBase(BaseModel):
    """Schéma de base pour les permissions."""
    can_view: bool = Field(default=True, description="Peut voir l'AO")
    can_edit_administrative: bool = Field(default=False, description="Peut modifier l'enveloppe administrative")
    can_edit_technique: bool = Field(default=False, description="Peut modifier l'enveloppe technique")
    can_edit_financiere: bool = Field(default=False, description="Peut modifier l'enveloppe financière")
    can_view_documents: bool = Field(default=True, description="Peut voir les documents")
    can_upload_documents: bool = Field(default=False, description="Peut uploader des documents")
    can_delete_documents: bool = Field(default=False, description="Peut supprimer des documents")
    can_change_status: bool = Field(default=False, description="Peut changer le statut business")
    can_export: bool = Field(default=True, description="Peut exporter les données")
    notes: Optional[str] = Field(None, max_length=500, description="Notes de l'administrateur")


class AOPermissionCreate(AOPermissionBase):
    """Schéma pour créer une permission."""
    user_id: UUID4 = Field(..., description="ID de l'utilisateur")
    ao_id: str = Field(..., description="ID de l'AO")


class AOPermissionUpdate(BaseModel):
    """Schéma pour mettre à jour une permission."""
    can_view: Optional[bool] = None
    can_edit_administrative: Optional[bool] = None
    can_edit_technique: Optional[bool] = None
    can_edit_financiere: Optional[bool] = None
    can_view_documents: Optional[bool] = None
    can_upload_documents: Optional[bool] = None
    can_delete_documents: Optional[bool] = None
    can_change_status: Optional[bool] = None
    can_export: Optional[bool] = None
    notes: Optional[str] = Field(None, max_length=500)


class AOPermissionResponse(AOPermissionBase):
    """Schéma pour la réponse d'une permission."""
    id: UUID4
    user_id: UUID4
    ao_id: str
    granted_by: UUID4
    granted_at: datetime
    updated_at: datetime
    revoked_at: Optional[datetime] = None
    
    # Informations utilisateur incluses
    user_email: Optional[str] = None
    user_name: Optional[str] = None
    
    # Information de qui a accordé la permission
    granted_by_email: Optional[str] = None
    granted_by_name: Optional[str] = None

    class Config:
        from_attributes = True


class AOPermissionBulkCreate(BaseModel):
    """Schéma pour affecter plusieurs utilisateurs à un AO avec les mêmes permissions."""
    ao_id: str = Field(..., description="ID de l'AO")
    user_ids: list[UUID4] = Field(..., description="Liste des IDs d'utilisateurs")
    permissions: AOPermissionBase = Field(..., description="Permissions à appliquer")


class AOPermissionPreset(str, Enum):
    """Presets de permissions prédéfinis."""
    VIEWER = "viewer"  # Peut uniquement voir
    EDITOR_ADMIN = "editor_admin"  # Peut modifier enveloppe administrative
    EDITOR_TECH = "editor_tech"  # Peut modifier enveloppe technique
    EDITOR_FINANCE = "editor_finance"  # Peut modifier enveloppe financière
    EDITOR_FULL = "editor_full"  # Peut tout modifier
    MANAGER = "manager"  # Peut tout faire sauf supprimer


class AOPermissionPresetCreate(BaseModel):
    """Schéma pour créer une permission avec un preset."""
    user_id: UUID4
    ao_id: str
    preset: AOPermissionPreset
    notes: Optional[str] = None


class AOUserSummary(BaseModel):
    """Résumé d'un utilisateur avec ses permissions."""
    user_id: UUID4
    email: str
    name: str
    permissions: AOPermissionResponse


class AOPermissionList(BaseModel):
    """Liste des permissions pour un AO."""
    ao_id: str
    ao_number: Optional[str]
    total_users: int
    permissions: list[AOPermissionResponse]


# Presets de permissions prédéfinis
PERMISSION_PRESETS = {
    AOPermissionPreset.VIEWER: {
        "can_view": True,
        "can_edit_administrative": False,
        "can_edit_technique": False,
        "can_edit_financiere": False,
        "can_view_documents": True,
        "can_upload_documents": False,
        "can_delete_documents": False,
        "can_change_status": False,
        "can_export": True,
    },
    AOPermissionPreset.EDITOR_ADMIN: {
        "can_view": True,
        "can_edit_administrative": True,
        "can_edit_technique": False,
        "can_edit_financiere": False,
        "can_view_documents": True,
        "can_upload_documents": True,
        "can_delete_documents": False,
        "can_change_status": False,
        "can_export": True,
    },
    AOPermissionPreset.EDITOR_TECH: {
        "can_view": True,
        "can_edit_administrative": False,
        "can_edit_technique": True,
        "can_edit_financiere": False,
        "can_view_documents": True,
        "can_upload_documents": True,
        "can_delete_documents": False,
        "can_change_status": False,
        "can_export": True,
    },
    AOPermissionPreset.EDITOR_FINANCE: {
        "can_view": True,
        "can_edit_administrative": False,
        "can_edit_technique": False,
        "can_edit_financiere": True,
        "can_view_documents": True,
        "can_upload_documents": True,
        "can_delete_documents": False,
        "can_change_status": False,
        "can_export": True,
    },
    AOPermissionPreset.EDITOR_FULL: {
        "can_view": True,
        "can_edit_administrative": True,
        "can_edit_technique": True,
        "can_edit_financiere": True,
        "can_view_documents": True,
        "can_upload_documents": True,
        "can_delete_documents": False,
        "can_change_status": True,
        "can_export": True,
    },
    AOPermissionPreset.MANAGER: {
        "can_view": True,
        "can_edit_administrative": True,
        "can_edit_technique": True,
        "can_edit_financiere": True,
        "can_view_documents": True,
        "can_upload_documents": True,
        "can_delete_documents": True,
        "can_change_status": True,
        "can_export": True,
    },
}
