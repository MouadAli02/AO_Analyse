"""Endpoints admin pour la gestion des utilisateurs et permissions."""
import logging
from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.database import get_db
from app.models.user import User
from app.models.ao_user_permission import AOUserPermission
from app.schemas.auth import UserResponse
from app.schemas.permissions import (
    AOPermissionCreate,
    AOPermissionUpdate,
    AOPermissionResponse,
    AOPermissionBulkCreate,
    AOPermissionPresetCreate,
    AOPermissionList,
    AOUserSummary,
)
from app.core.dependencies import get_current_admin_user
from app.services.permission_service import PermissionService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(get_current_admin_user)])


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Liste tous les utilisateurs (admin uniquement).
    
    Returns:
        Liste des utilisateurs
    """
    result = await db.execute(select(User))
    users = result.scalars().all()
    
    return [
        UserResponse(
            id=str(user.id),
            email=user.email,
            name=user.name,
            picture=user.picture,
            role=user.role,
            is_active=user.is_active,
            is_approved=user.is_approved,
            created_at=user.created_at,
            last_login=user.last_login
        )
        for user in users
    ]


@router.get("/users/pending", response_model=List[UserResponse])
async def list_pending_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Liste les utilisateurs en attente d'approbation (admin uniquement).
    
    Returns:
        Liste des utilisateurs non approuvés
    """
    result = await db.execute(
        select(User).where(User.is_approved == False)
    )
    users = result.scalars().all()
    
    return [
        UserResponse(
            id=str(user.id),
            email=user.email,
            name=user.name,
            picture=user.picture,
            role=user.role,
            is_active=user.is_active,
            is_approved=user.is_approved,
            created_at=user.created_at,
            last_login=user.last_login
        )
        for user in users
    ]


@router.post("/users/{user_id}/approve")
async def approve_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Approuve un utilisateur (admin uniquement).
    
    Args:
        user_id: ID de l'utilisateur à approuver
        
    Returns:
        Message de confirmation
    """
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé"
        )
    
    user.is_approved = True
    user.is_active = True  # Réactiver l'utilisateur lors de l'approbation
    await db.commit()
    
    logger.info(f"Utilisateur {user.email} approuvé par {current_user.email}")
    
    # Envoyer email de notification
    from app.services.email_service import email_service
    email_sent = email_service.send_approval_email(user.email, user.name)
    
    return {
        "message": f"Utilisateur {user.email} approuvé avec succès",
        "email_sent": email_sent
    }


@router.post("/users/{user_id}/revoke")
async def revoke_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Révoque l'accès d'un utilisateur (admin uniquement).
    
    Args:
        user_id: ID de l'utilisateur à révoquer
        
    Returns:
        Message de confirmation
    """
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé"
        )
    
    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vous ne pouvez pas révoquer votre propre accès"
        )
    
    user.is_approved = False
    user.is_active = False
    await db.commit()
    
    logger.info(f"Utilisateur {user.email} révoqué par {current_user.email}")
    
    # Envoyer email de notification
    from app.services.email_service import email_service
    email_sent = email_service.send_revocation_email(user.email, user.name)
    
    return {
        "message": f"Accès de {user.email} révoqué avec succès",
        "email_sent": email_sent
    }


@router.post("/users/{user_id}/toggle-admin")
async def toggle_admin_role(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Bascule le rôle admin d'un utilisateur (admin uniquement).
    
    Args:
        user_id: ID de l'utilisateur
        
    Returns:
        Message de confirmation
    """
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé"
        )
    
    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vous ne pouvez pas modifier votre propre rôle"
        )
    
    # Basculer le rôle
    new_role = "admin" if user.role == "user" else "user"
    user.role = new_role
    await db.commit()
    
    logger.info(f"Rôle de {user.email} changé en {new_role} par {current_user.email}")
    
    return {"message": f"Rôle de {user.email} changé en {new_role}"}


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Supprime un utilisateur (admin uniquement).
    
    Args:
        user_id: ID de l'utilisateur à supprimer
        
    Returns:
        Message de confirmation
    """
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Utilisateur non trouvé"
        )
    
    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vous ne pouvez pas supprimer votre propre compte"
        )
    
    await db.delete(user)
    await db.commit()
    
    logger.info(f"Utilisateur {user.email} supprimé par {current_user.email}")
    
    return {"message": f"Utilisateur {user.email} supprimé avec succès"}


# ============================================================================
# ENDPOINTS DE GESTION DES PERMISSIONS PAR AO
# ============================================================================

@router.post("/permissions", response_model=AOPermissionResponse, status_code=status.HTTP_201_CREATED)
async def create_ao_permission(
    permission_data: AOPermissionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Affecte un utilisateur à un AO avec des permissions spécifiques (admin uniquement).
    
    Args:
        permission_data: Données de la permission à créer
        
    Returns:
        Permission créée avec les détails
    """
    # Utiliser le service synchrone avec la session async
    # Note: Il faudra peut-être adapter si on reste en async
    from sqlalchemy.orm import Session
    
    # Pour l'instant, on utilise la session async
    permission = PermissionService.create_permission(
        db, permission_data, current_user.id
    )
    
    logger.info(
        f"Admin {current_user.email} a affecté l'utilisateur {permission_data.user_id} "
        f"à l'AO {permission_data.ao_id}"
    )
    
    # Charger les relations pour la réponse
    await db.refresh(permission, ["user", "granted_by_user"])
    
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
        user_email=permission.user.email if permission.user else None,
        user_name=permission.user.name if permission.user else None,
        granted_by_email=permission.granted_by_user.email if permission.granted_by_user else None,
        granted_by_name=permission.granted_by_user.name if permission.granted_by_user else None,
    )


@router.post("/permissions/preset", response_model=AOPermissionResponse, status_code=status.HTTP_201_CREATED)
async def create_ao_permission_with_preset(
    preset_data: AOPermissionPresetCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Affecte un utilisateur à un AO en utilisant un preset de permissions (admin uniquement).
    
    Les presets disponibles:
    - viewer: Lecture seule
    - editor_admin: Édition enveloppe administrative
    - editor_tech: Édition enveloppe technique
    - editor_finance: Édition enveloppe financière
    - editor_full: Édition de toutes les enveloppes
    - manager: Droits complets sauf suppression
    
    Args:
        preset_data: Données avec preset
        
    Returns:
        Permission créée
    """
    from app.schemas.permissions import PERMISSION_PRESETS
    from sqlalchemy.orm import selectinload
    
    # Vérifier que l'utilisateur existe
    user_result = await db.execute(select(User).where(User.id == preset_data.user_id))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Utilisateur {preset_data.user_id} non trouvé"
        )
    
    # Vérifier que l'AO existe
    from app.models.ao import AppelOffre
    ao_result = await db.execute(select(AppelOffre).where(AppelOffre.id == preset_data.ao_id))
    ao = ao_result.scalar_one_or_none()
    if not ao:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"AO {preset_data.ao_id} non trouvé"
        )
    
    # Vérifier si une permission existe déjà
    existing_result = await db.execute(
        select(AOUserPermission).where(
            AOUserPermission.user_id == preset_data.user_id,
            AOUserPermission.ao_id == preset_data.ao_id,
            AOUserPermission.revoked_at.is_(None)
        )
    )
    existing = existing_result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cet utilisateur a déjà accès à cet AO"
        )
    
    # Récupérer les permissions du preset
    preset_perms = PERMISSION_PRESETS[preset_data.preset]
    
    # Créer la permission
    permission = AOUserPermission(
        user_id=preset_data.user_id,
        ao_id=preset_data.ao_id,
        notes=preset_data.notes or f"Preset: {preset_data.preset.value}",
        granted_by=current_user.id,
        **preset_perms
    )
    
    db.add(permission)
    await db.commit()
    await db.refresh(permission)
    
    # Charger les relations
    await db.refresh(permission, ["user", "granted_by_user"])
    
    logger.info(
        f"Admin {current_user.email} a affecté l'utilisateur {preset_data.user_id} "
        f"à l'AO {preset_data.ao_id} avec le preset {preset_data.preset.value}"
    )
    
    return AOPermissionResponse(
        id=str(permission.id),
        user_id=str(permission.user_id),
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
        granted_by=str(permission.granted_by) if permission.granted_by else None,
        granted_at=permission.granted_at,
        updated_at=permission.updated_at,
        revoked_at=permission.revoked_at,
        user_email=permission.user.email if permission.user else None,
        user_name=permission.user.name if permission.user else None,
        granted_by_email=permission.granted_by_user.email if permission.granted_by_user else None,
        granted_by_name=permission.granted_by_user.name if permission.granted_by_user else None,
    )


@router.post("/permissions/bulk", response_model=List[AOPermissionResponse])
async def bulk_assign_users_to_ao(
    bulk_data: AOPermissionBulkCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Affecte plusieurs utilisateurs à un AO avec les mêmes permissions (admin uniquement).
    
    Args:
        bulk_data: Données d'affectation en masse
        
    Returns:
        Liste des permissions créées
    """
    permissions = []
    
    for user_id in bulk_data.user_ids:
        try:
            permission_data = AOPermissionCreate(
                user_id=user_id,
                ao_id=bulk_data.ao_id,
                **bulk_data.permissions.model_dump()
            )
            
            permission = PermissionService.create_permission(
                db, permission_data, current_user.id
            )
            
            await db.refresh(permission, ["user", "granted_by_user"])
            
            permissions.append(AOPermissionResponse(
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
                user_email=permission.user.email if permission.user else None,
                user_name=permission.user.name if permission.user else None,
                granted_by_email=permission.granted_by_user.email if permission.granted_by_user else None,
                granted_by_name=permission.granted_by_user.name if permission.granted_by_user else None,
            ))
            
        except HTTPException as e:
            logger.warning(f"Échec de l'affectation pour l'utilisateur {user_id}: {e.detail}")
            continue
    
    logger.info(
        f"Admin {current_user.email} a affecté {len(permissions)} utilisateurs "
        f"à l'AO {bulk_data.ao_id}"
    )
    
    return permissions


@router.get("/permissions/ao/{ao_id}", response_model=AOPermissionList)
async def get_ao_permissions(
    ao_id: str,
    include_revoked: bool = Query(False, description="Inclure les permissions révoquées"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Liste toutes les permissions pour un AO spécifique (admin uniquement).
    
    Args:
        ao_id: ID de l'AO
        include_revoked: Inclure les permissions révoquées
        
    Returns:
        Liste des permissions avec détails des utilisateurs
    """
    # Récupérer les permissions avec jointures
    from sqlalchemy.orm import selectinload
    
    query = select(AOUserPermission).options(
        selectinload(AOUserPermission.user),
        selectinload(AOUserPermission.granted_by_user)
    ).where(AOUserPermission.ao_id == ao_id)
    
    if not include_revoked:
        query = query.where(AOUserPermission.revoked_at.is_(None))
    
    result = await db.execute(query)
    permissions = result.scalars().all()
    
    # Récupérer l'AO pour les infos
    from app.models.ao import AppelOffre
    ao_result = await db.execute(select(AppelOffre).where(AppelOffre.id == ao_id))
    ao = ao_result.scalar_one_or_none()
    
    permission_responses = []
    for perm in permissions:
        permission_responses.append(AOPermissionResponse(
            id=str(perm.id),
            user_id=str(perm.user_id),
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
            granted_by=str(perm.granted_by) if perm.granted_by else None,
            granted_at=perm.granted_at,
            updated_at=perm.updated_at,
            revoked_at=perm.revoked_at,
            user_email=perm.user.email if perm.user else None,
            user_name=perm.user.name if perm.user else None,
            granted_by_email=perm.granted_by_user.email if perm.granted_by_user else None,
            granted_by_name=perm.granted_by_user.name if perm.granted_by_user else None,
        ))
    
    return AOPermissionList(
        ao_id=ao_id,
        ao_number=ao.ao_number if ao else None,
        total_users=len(permission_responses),
        permissions=permission_responses
    )


@router.patch("/permissions/{permission_id}", response_model=AOPermissionResponse)
async def update_ao_permission(
    permission_id: UUID,
    update_data: AOPermissionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Met à jour une permission existante (admin uniquement).
    
    Args:
        permission_id: ID de la permission
        update_data: Nouvelles valeurs des permissions
        
    Returns:
        Permission mise à jour
    """
    permission = PermissionService.update_permission(db, permission_id, update_data)
    
    logger.info(
        f"Admin {current_user.email} a mis à jour la permission {permission_id}"
    )
    
    await db.refresh(permission, ["user", "granted_by_user"])
    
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
        user_email=permission.user.email if permission.user else None,
        user_name=permission.user.name if permission.user else None,
        granted_by_email=permission.granted_by_user.email if permission.granted_by_user else None,
        granted_by_name=permission.granted_by_user.name if permission.granted_by_user else None,
    )


@router.delete("/permissions/{permission_id}", response_model=AOPermissionResponse)
async def revoke_ao_permission(
    permission_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Révoque une permission (soft delete) (admin uniquement).
    
    Args:
        permission_id: ID de la permission à révoquer
        
    Returns:
        Permission révoquée
    """
    permission = PermissionService.revoke_permission(db, permission_id)
    
    logger.info(
        f"Admin {current_user.email} a révoqué la permission {permission_id} "
        f"(utilisateur {permission.user_id}, AO {permission.ao_id})"
    )
    
    await db.refresh(permission, ["user", "granted_by_user"])
    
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
        user_email=permission.user.email if permission.user else None,
        user_name=permission.user.name if permission.user else None,
        granted_by_email=permission.granted_by_user.email if permission.granted_by_user else None,
        granted_by_name=permission.granted_by_user.name if permission.granted_by_user else None,
    )

