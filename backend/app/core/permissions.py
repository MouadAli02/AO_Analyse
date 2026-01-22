"""Dépendances pour vérifier les permissions utilisateur sur les AO."""
from typing import Optional
from uuid import UUID
from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.ao_user_permission import AOUserPermission
from app.core.dependencies import get_current_user
from app.services.permission_service import PermissionService
from app.schemas.permissions import EnvelopeType


class PermissionChecker:
    """
    Classe pour vérifier les permissions utilisateur sur les AO.
    
    Peut être utilisée comme dépendance FastAPI pour protéger les endpoints.
    """
    
    def __init__(
        self,
        ao_id: str,
        required_permission: Optional[str] = None,
        required_envelope: Optional[EnvelopeType] = None,
        allow_admin_bypass: bool = True
    ):
        """
        Initialize le vérificateur de permissions.
        
        Args:
            ao_id: ID de l'AO à vérifier
            required_permission: Permission requise (ex: "can_view", "can_edit_administrative")
            required_envelope: Type d'enveloppe pour les permissions d'édition
            allow_admin_bypass: Si True, les admins bypassent toutes les permissions
        """
        self.ao_id = ao_id
        self.required_permission = required_permission
        self.required_envelope = required_envelope
        self.allow_admin_bypass = allow_admin_bypass
    
    def __call__(
        self,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user)
    ) -> AOUserPermission:
        """
        Vérifie si l'utilisateur a la permission requise.
        
        Returns:
            L'objet AOUserPermission si l'utilisateur a la permission
            
        Raises:
            HTTPException: Si l'utilisateur n'a pas la permission
        """
        # Les admins ont tous les droits (si allow_admin_bypass)
        if self.allow_admin_bypass and current_user.role == "admin":
            # Créer un objet permission virtuel pour les admins
            return self._create_admin_permission(current_user.id)
        
        # Récupérer la permission de l'utilisateur
        permission = PermissionService.get_user_permission(
            db, current_user.id, self.ao_id
        )
        
        if not permission:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Vous n'avez pas accès à l'AO {self.ao_id}"
            )
        
        # Vérifier la permission spécifique si demandée
        if self.required_permission:
            if not getattr(permission, self.required_permission, False):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Permission '{self.required_permission}' requise pour cette action"
                )
        
        # Vérifier la permission d'enveloppe si demandée
        if self.required_envelope:
            can_edit = PermissionService.user_can_edit_envelope(
                db, current_user.id, self.ao_id, self.required_envelope
            )
            if not can_edit:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Vous n'avez pas la permission de modifier l'enveloppe {self.required_envelope.value}"
                )
        
        return permission
    
    def _create_admin_permission(self, user_id: UUID) -> AOUserPermission:
        """Crée un objet permission virtuel pour les admins avec tous les droits."""
        # Note: Ceci est un objet non persisté, juste pour la cohérence de l'API
        perm = AOUserPermission()
        perm.user_id = user_id
        perm.ao_id = self.ao_id
        perm.can_view = True
        perm.can_edit_administrative = True
        perm.can_edit_technique = True
        perm.can_edit_financiere = True
        perm.can_view_documents = True
        perm.can_upload_documents = True
        perm.can_delete_documents = True
        perm.can_change_status = True
        perm.can_export = True
        return perm


def require_ao_access(ao_id: str):
    """
    Dépendance pour vérifier que l'utilisateur a accès à un AO.
    
    Usage:
        @router.get("/ao/{ao_id}")
        async def get_ao(
            ao_id: str,
            permission: AOUserPermission = Depends(require_ao_access(ao_id))
        ):
            ...
    """
    return PermissionChecker(ao_id=ao_id, required_permission="can_view")


def require_envelope_edit(ao_id: str, envelope_type: EnvelopeType):
    """
    Dépendance pour vérifier que l'utilisateur peut modifier une enveloppe.
    
    Usage:
        @router.patch("/ao/{ao_id}/administrative")
        async def update_administrative(
            ao_id: str,
            permission: AOUserPermission = Depends(
                require_envelope_edit(ao_id, EnvelopeType.ADMINISTRATIVE)
            )
        ):
            ...
    """
    return PermissionChecker(ao_id=ao_id, required_envelope=envelope_type)


def require_permission(ao_id: str, permission_name: str):
    """
    Dépendance générique pour vérifier une permission spécifique.
    
    Usage:
        @router.post("/ao/{ao_id}/documents")
        async def upload_document(
            ao_id: str,
            permission: AOUserPermission = Depends(
                require_permission(ao_id, "can_upload_documents")
            )
        ):
            ...
    """
    return PermissionChecker(ao_id=ao_id, required_permission=permission_name)


async def get_user_accessible_aos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> list[str]:
    """
    Dépendance pour récupérer la liste des IDs d'AO accessibles par l'utilisateur.
    
    Les admins ont accès à tous les AO.
    Les utilisateurs normaux ont accès uniquement aux AO qui leur sont affectés.
    
    Returns:
        Liste des IDs d'AO accessibles
    """
    # Les admins ont accès à tous les AO
    if current_user.role == "admin":
        return None  # None signifie "tous"
    
    # Récupérer les AO de l'utilisateur
    permissions = PermissionService.get_user_aos(db, current_user.id)
    return [perm.ao_id for perm in permissions if perm.can_view]
