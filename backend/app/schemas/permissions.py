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
    can_edit: bool = Field(default=False, description="Peut modifier l'AO")
    notes: Optional[str] = Field(None, max_length=500, description="Notes de l'administrateur")


class AOPermissionCreate(AOPermissionBase):
    """Schéma pour créer une permission."""
    user_id: UUID4 = Field(..., description="ID de l'utilisateur")
    ao_id: str = Field(..., description="ID de l'AO")


class AOPermissionUpdate(BaseModel):
    """Schéma pour mettre à jour une permission."""
    can_view: Optional[bool] = None
    can_edit: Optional[bool] = None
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
    EDITOR = "editor"  # Peut tout modifier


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
    """Liste des permissions pour un AO ou un utilisateur."""
    ao_id: Optional[str] = None
    ao_number: Optional[str] = None
    total_users: int
    permissions: list[AOPermissionResponse]


# Presets de permissions prédéfinis
PERMISSION_PRESETS = {
    AOPermissionPreset.VIEWER: {
        "can_view": True,
        "can_edit": False,
    },
    AOPermissionPreset.EDITOR: {
        "can_view": True,
        "can_edit": True,
    },
}
