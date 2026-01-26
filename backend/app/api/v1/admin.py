"""Endpoints admin pour la gestion des utilisateurs et permissions."""
import logging
from datetime import datetime
from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete as sql_delete, and_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.database import get_db
from app.models.user import User
from app.models.ao_user_permission import AOUserPermission
from app.models.ao import AppelOffre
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
    
    # Supprimer d'abord toutes les permissions AO liées à cet utilisateur
    await db.execute(
        sql_delete(AOUserPermission).where(AOUserPermission.user_id == user.id)
    )
    await db.commit()
    # Ensuite supprimer l'utilisateur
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
    from sqlalchemy.orm import selectinload
    
    # Vérifier que l'utilisateur existe
    stmt_user = select(User).where(User.id == permission_data.user_id)
    result_user = await db.execute(stmt_user)
    user = result_user.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Utilisateur {permission_data.user_id} non trouvé"
        )
    
    # Vérifier que l'AO existe
    stmt_ao = select(AppelOffre).where(AppelOffre.id == permission_data.ao_id)
    result_ao = await db.execute(stmt_ao)
    ao = result_ao.scalar_one_or_none()
    
    if not ao:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"AO {permission_data.ao_id} non trouvé"
        )
    
    # Vérifier si une permission existe déjà
    stmt_existing = select(AOUserPermission).where(
        and_(
            AOUserPermission.user_id == permission_data.user_id,
            AOUserPermission.ao_id == permission_data.ao_id
        )
    )
    result_existing = await db.execute(stmt_existing)
    existing = result_existing.scalar_one_or_none()
    
    try:
        if existing:
            # Mettre à jour la permission existante
            await db.execute(
                update(AOUserPermission).
                where(AOUserPermission.id == existing.id).
                values(
                    can_view=permission_data.can_view,
                    can_edit=permission_data.can_edit,
                    notes=permission_data.notes,
                    updated_at=datetime.utcnow()
                )
            )
            await db.commit()
            
            # Recharger la permission mise à jour
            stmt_perm = select(AOUserPermission).where(
                AOUserPermission.id == existing.id
            ).options(
                selectinload(AOUserPermission.user),
                selectinload(AOUserPermission.granted_by_user)
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one()
            
            logger.info(
                f"Admin {current_user.email} a mis à jour la permission de l'utilisateur {permission_data.user_id} "
                f"sur l'AO {permission_data.ao_id}"
            )
        else:
            # Créer une nouvelle permission
            permission = AOUserPermission(
            user_id=permission_data.user_id,
            ao_id=permission_data.ao_id,
            can_view=permission_data.can_view,
            can_edit=permission_data.can_edit,
            notes=permission_data.notes,
            granted_by=current_user.id,
        )
        
        db.add(permission)
        await db.commit()
        await db.refresh(permission)
        
        logger.info(
            f"Admin {current_user.email} a affecté l'utilisateur {permission_data.user_id} "
            f"à l'AO {permission_data.ao_id}"
        )
        
        # Charger les relations pour la réponse
        stmt_perm = select(AOUserPermission).where(
            AOUserPermission.id == permission.id
        ).options(
            selectinload(AOUserPermission.user),
            selectinload(AOUserPermission.granted_by_user)
        )
        result_perm = await db.execute(stmt_perm)
        permission = result_perm.scalar_one()
    
    except IntegrityError as e:
        await db.rollback()
        logger.error(f"Erreur d'intégrité lors de la création/mise à jour de permission: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Conflit de données - cette permission existe peut-être déjà"
        )
    except SQLAlchemyError as e:
        await db.rollback()
        logger.error(f"Erreur de base de données: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erreur lors de la création/mise à jour de la permission"
        )
    except Exception as e:
        await db.rollback()
        logger.error(f"Erreur inattendue: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Une erreur inattendue s'est produite"
        )
    
    return AOPermissionResponse(
        id=permission.id,
        user_id=permission.user_id,
        ao_id=permission.ao_id,
        can_view=permission.can_view,
        can_edit=permission.can_edit,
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
            AOUserPermission.ao_id == preset_data.ao_id
        )
    )
    existing = existing_result.scalar_one_or_none()
    
    # Récupérer les permissions du preset
    preset_perms = PERMISSION_PRESETS[preset_data.preset]
    
    try:
        if existing:
            # Mettre à jour la permission existante avec un UPDATE SQL
            await db.execute(
                update(AOUserPermission).
                where(AOUserPermission.id == existing.id).
                values(
                    **preset_perms,
                    notes=preset_data.notes or f"Preset: {preset_data.preset.value}",
                    updated_at=datetime.utcnow()
                )
            )
            await db.commit()
            
            # Recharger la permission mise à jour
            permission_result = await db.execute(
                select(AOUserPermission).
                where(AOUserPermission.id == existing.id).
                options(selectinload(AOUserPermission.user), selectinload(AOUserPermission.granted_by_user))
            )
            permission = permission_result.scalar_one()
            
            logger.info(
                f"Admin {current_user.email} a mis à jour les permissions de l'utilisateur {preset_data.user_id} "
                f"pour l'AO {preset_data.ao_id} avec le preset {preset_data.preset.value}"
            )
        else:
            # Créer une nouvelle permission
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
            
            logger.info(
                f"Admin {current_user.email} a affecté l'utilisateur {preset_data.user_id} "
            f"à l'AO {preset_data.ao_id} avec le preset {preset_data.preset.value}"
        )
    
        # Charger les relations pour le cas de création (déjà fait pour update)
        if not existing:
            await db.refresh(permission, ["user", "granted_by_user"])
    
    except IntegrityError as e:
        await db.rollback()
        logger.error(f"Erreur d'intégrité lors de la création/mise à jour de permission avec preset: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Conflit de données - cette permission existe peut-être déjà"
        )
    except SQLAlchemyError as e:
        await db.rollback()
        logger.error(f"Erreur de base de données: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erreur lors de la création/mise à jour de la permission"
        )
    except Exception as e:
        await db.rollback()
        logger.error(f"Erreur inattendue: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Une erreur inattendue s'est produite"
        )
    
    return AOPermissionResponse(
        id=str(permission.id),
        user_id=str(permission.user_id),
        ao_id=permission.ao_id,
        can_view=permission.can_view,
        can_edit=permission.can_edit,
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
                can_edit=permission.can_edit,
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
    
    result = await db.execute(query)
    permissions = result.scalars().all()
    
    # Récupérer l'AO pour les infos
    ao_result = await db.execute(select(AppelOffre).where(AppelOffre.id == ao_id))
    ao = ao_result.scalar_one_or_none()
    
    permission_responses = []
    for perm in permissions:
        permission_responses.append(AOPermissionResponse(
            id=str(perm.id),
            user_id=str(perm.user_id),
            ao_id=perm.ao_id,
            can_view=perm.can_view,
            can_edit=perm.can_edit,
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


@router.get("/permissions/user/{user_id}", response_model=AOPermissionList)
async def get_user_permissions(
    user_id: str,
    include_revoked: bool = Query(False, description="Inclure les permissions révoquées"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Liste toutes les permissions d'un utilisateur (admin uniquement).
    
    Args:
        user_id: ID de l'utilisateur
        include_revoked: Inclure les permissions révoquées
        
    Returns:
        Liste des permissions avec détails des AO
    """
    from sqlalchemy.orm import selectinload
    
    # Vérifier que l'utilisateur existe
    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Utilisateur {user_id} non trouvé"
        )
    
    # Récupérer les permissions avec jointures
    query = select(AOUserPermission).options(
        selectinload(AOUserPermission.user),
        selectinload(AOUserPermission.granted_by_user)
    ).where(AOUserPermission.user_id == user_id)
    
    result = await db.execute(query)
    permissions = result.scalars().all()
    
    permission_responses = []
    for perm in permissions:
        permission_responses.append(AOPermissionResponse(
            id=str(perm.id),
            user_id=str(perm.user_id),
            ao_id=perm.ao_id,
            can_view=perm.can_view,
            can_edit=perm.can_edit,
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
        ao_id=None,  # Pas d'AO spécifique
        ao_number=None,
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
    from sqlalchemy.orm import selectinload
    from datetime import datetime
    
    # Récupérer la permission
    stmt = select(AOUserPermission).where(
        AOUserPermission.id == permission_id
    ).options(
        selectinload(AOUserPermission.user),
        selectinload(AOUserPermission.granted_by_user)
    )
    result = await db.execute(stmt)
    permission = result.scalar_one_or_none()
    
    if not permission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Permission non trouvée"
        )
    
    if permission.revoked_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cette permission a été révoquée"
        )
    
    # Préparer les valeurs à mettre à jour
    update_values = update_data.model_dump(exclude_unset=True)
    update_values['updated_at'] = datetime.utcnow()
    
    # Mettre à jour avec UPDATE SQL
    await db.execute(
        update(AOUserPermission).
        where(AOUserPermission.id == permission_id).
        values(**update_values)
    )
    await db.commit()
    
    # Recharger la permission mise à jour
    result = await db.execute(
        select(AOUserPermission).
        where(AOUserPermission.id == permission_id).
        options(
            selectinload(AOUserPermission.user),
            selectinload(AOUserPermission.granted_by_user)
        )
    )
    permission = result.scalar_one()
    
    logger.info(
        f"Admin {current_user.email} a mis à jour la permission {permission_id}"
    )
    
    return AOPermissionResponse(
        id=permission.id,
        user_id=permission.user_id,
        ao_id=permission.ao_id,
        can_view=permission.can_view,
        can_edit=permission.can_edit,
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


@router.delete("/permissions/{permission_id}")
async def revoke_ao_permission(
    permission_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Supprime une permission (hard delete) (admin uniquement).
    
    Args:
        permission_id: ID de la permission à supprimer
        
    Returns:
        Message de confirmation
    """
    
    # Récupérer la permission pour logs avant suppression
    stmt = select(AOUserPermission).where(
        AOUserPermission.id == permission_id
    )
    result = await db.execute(stmt)
    permission = result.scalar_one_or_none()
    
    if not permission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Permission non trouvée"
        )
    
    # Sauvegarder les infos pour le log
    user_id = permission.user_id
    ao_id = permission.ao_id
    
    # Supprimer la permission (hard delete)
    await db.execute(
        sql_delete(AOUserPermission).
        where(AOUserPermission.id == permission_id)
    )
    await db.commit()
    
    logger.info(
        f"Admin {current_user.email} a supprimé la permission {permission_id} "
        f"(utilisateur {user_id}, AO {ao_id})"
    )
    
    return {"message": "Permission supprimée avec succès", "id": str(permission_id)}

