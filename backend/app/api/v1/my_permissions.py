"""Endpoints pour que les utilisateurs consultent leurs propres permissions et AO."""
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.models.ao import AppelOffre
from app.schemas.permissions import AOPermissionResponse, AOUserSummary
from app.schemas.ao import AppelOffreResponse
from app.core.dependencies import get_current_user
from app.services.permission_service import PermissionService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/my", tags=["My Permissions"])


@router.get("/permissions", response_model=List[AOPermissionResponse])
async def get_my_permissions(
    include_revoked: bool = Query(False, description="Inclure les permissions révoquées"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère toutes les permissions de l'utilisateur connecté.
    
    Returns:
        Liste des permissions de l'utilisateur avec détails des AO
    """
    # Les admins n'ont pas de permissions explicites (ils ont accès à tout)
    if current_user.role == "admin":
        return []
    
    permissions = PermissionService.get_user_aos(db, current_user.id, include_revoked)
    
    permission_responses = []
    for perm in permissions:
        permission_responses.append(AOPermissionResponse(
            id=perm.id,
            user_id=perm.user_id,
            ao_id=perm.ao_id,
            can_view=perm.can_view,
            can_edit_administrative=perm.can_edit_administrative,
            can_edit_technique=perm.can_edit_technique,
            can_edit_financiere=perm.can_edit_financiere,
            can_view_documents=perm.can_view_documents,
            can_upload_documents=perm.can_upload_documents,
            can_delete_documents=perm.can_delete_documents,
            can_change_status=perm.can_change_status,
            can_export=perm.can_export,
            notes=perm.notes,
            granted_by=perm.granted_by,
            granted_at=perm.granted_at,
            updated_at=perm.updated_at,
            revoked_at=perm.revoked_at,
            user_email=current_user.email,
            user_name=current_user.name,
            granted_by_email=perm.granted_by_user.email if perm.granted_by_user else None,
            granted_by_name=perm.granted_by_user.name if perm.granted_by_user else None,
        ))
    
    return permission_responses


@router.get("/aos", response_model=List[AppelOffreResponse])
async def get_my_aos(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère tous les AO accessibles par l'utilisateur connecté.
    
    Les admins voient tous les AO.
    Les utilisateurs normaux voient uniquement les AO qui leur sont affectés.
    
    Returns:
        Liste des AO accessibles
    """
    # Les admins ont accès à tous les AO
    if current_user.role == "admin":
        result = await db.execute(select(AppelOffre))
        aos = result.scalars().all()
    else:
        # Récupérer les AO de l'utilisateur via les permissions
        permissions = PermissionService.get_user_aos(db, current_user.id, include_revoked=False)
        ao_ids = [perm.ao_id for perm in permissions if perm.can_view]
        
        if not ao_ids:
            return []
        
        result = await db.execute(
            select(AppelOffre).where(AppelOffre.id.in_(ao_ids))
        )
        aos = result.scalars().all()
    
    # Convertir en réponses
    from app.schemas.ao import AppelOffreResponse
    
    ao_responses = []
    for ao in aos:
        ao_responses.append(AppelOffreResponse(
            id=ao.id,
            ao_number=ao.ao_number,
            status=ao.status,
            business_status=ao.business_status,
            created_at=ao.created_at,
            updated_at=ao.updated_at,
            uploaded_by=ao.uploaded_by,
            input_path=ao.input_path,
            output_path=ao.output_path,
            processing_started_at=ao.processing_started_at,
            processing_completed_at=ao.processing_completed_at,
            total_documents=ao.total_documents,
            total_size_bytes=ao.total_size_bytes,
            processing_duration_ms=ao.processing_duration_ms,
            error_message=ao.error_message,
            error_type=ao.error_type,
        ))
    
    return ao_responses


@router.get("/aos/{ao_id}/permission", response_model=Optional[AOPermissionResponse])
async def get_my_permission_for_ao(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère la permission de l'utilisateur pour un AO spécifique.
    
    Args:
        ao_id: ID de l'AO
        
    Returns:
        Permission de l'utilisateur sur cet AO, ou None si pas d'accès
    """
    # Les admins ont tous les droits
    if current_user.role == "admin":
        # Créer une permission virtuelle pour l'admin
        return AOPermissionResponse(
            id=None,  # Virtual permission
            user_id=current_user.id,
            ao_id=ao_id,
            can_view=True,
            can_edit_administrative=True,
            can_edit_technique=True,
            can_edit_financiere=True,
            can_view_documents=True,
            can_upload_documents=True,
            can_delete_documents=True,
            can_change_status=True,
            can_export=True,
            notes="Admin - Accès complet",
            granted_by=current_user.id,
            granted_at=current_user.created_at,
            updated_at=current_user.updated_at,
            revoked_at=None,
            user_email=current_user.email,
            user_name=current_user.name,
            granted_by_email=current_user.email,
            granted_by_name=current_user.name,
        )
    
    # Récupérer la permission
    permission = PermissionService.get_user_permission(db, current_user.id, ao_id)
    
    if not permission:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous n'avez pas accès à cet AO"
        )
    
    return AOPermissionResponse(
        id=permission.id,
        user_id=permission.user_id,
        ao_id=permission.ao_id,
        can_view=permission.can_view,
        can_edit_administrative=permission.can_edit_administrative,
        can_edit_technique=permission.can_edit_technique,
        can_edit_financiere=permission.can_edit_financiere,
        can_view_documents=permission.can_view_documents,
        can_upload_documents=permission.can_upload_documents,
        can_delete_documents=permission.can_delete_documents,
        can_change_status=permission.can_change_status,
        can_export=permission.can_export,
        notes=permission.notes,
        granted_by=permission.granted_by,
        granted_at=permission.granted_at,
        updated_at=permission.updated_at,
        revoked_at=permission.revoked_at,
        user_email=current_user.email,
        user_name=current_user.name,
        granted_by_email=permission.granted_by_user.email if permission.granted_by_user else None,
        granted_by_name=permission.granted_by_user.name if permission.granted_by_user else None,
    )
