"""Endpoints admin pour la gestion des utilisateurs."""
import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.database import get_db
from app.models.user import User
from app.schemas.auth import UserResponse
from app.core.dependencies import get_current_admin_user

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
