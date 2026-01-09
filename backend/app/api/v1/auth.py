"""Endpoints pour l'authentification Google OAuth2."""
import logging
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.schemas.auth import TokenResponse, UserResponse
from app.services.google_oauth_service import google_oauth_service
from app.services.token_service import TokenService
from app.core.dependencies import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.get("/google/login")
async def google_login():
    """
    Redirige l'utilisateur vers Google pour l'authentification OAuth2.
    
    Returns:
        RedirectResponse vers Google OAuth2
    """
    authorization_url = google_oauth_service.get_authorization_url()
    return RedirectResponse(url=authorization_url)


@router.get("/google/callback")
async def google_callback(
    code: str,
    response: Response,
    db: AsyncSession = Depends(get_db)
):
    """
    Callback appelé par Google après l'authentification.
    Échange le code contre un access token, récupère les infos utilisateur,
    crée ou met à jour l'utilisateur dans la DB, génère access + refresh tokens.
    
    Args:
        code: Code d'autorisation fourni par Google
        response: Response object pour définir les cookies
        db: Session de base de données
        
    Returns:
        RedirectResponse vers le frontend avec le token et user en query params
        
    Raises:
        HTTPException: En cas d'erreur lors de l'authentification
    """
    try:
        # Échanger le code contre un access token
        token_data = await google_oauth_service.exchange_code_for_token(code)
        access_token = token_data.get("access_token")

        if not access_token:
            # Rediriger vers le frontend avec erreur
            return RedirectResponse(url="http://localhost:3000/login?error=no_token")

        # Récupérer les infos utilisateur depuis Google
        user_info = await google_oauth_service.get_user_info(access_token)
        
        google_id = user_info.get("id")
        email = user_info.get("email")
        name = user_info.get("name")
        picture = user_info.get("picture")

        if not google_id or not email:
            return RedirectResponse(url="http://localhost:3000/login?error=incomplete_info")

        # Vérifier si l'utilisateur existe déjà
        result = await db.execute(
            select(User).where(User.google_id == google_id)
        )
        user = result.scalar_one_or_none()

        # Vérifier whitelist pour auto-approve
        from app.config import settings
        domain = email.split("@")[-1].lower()
        auto_approve = False
        
        # Vérifier domaine autorisé
        if settings.allowed_domains and domain in [d.lower() for d in settings.allowed_domains]:
            auto_approve = True
        
        # Vérifier email autorisé
        if settings.allowed_emails and email.lower() in [e.lower() for e in settings.allowed_emails]:
            auto_approve = True
        
        # Si l'utilisateur existe et a le rôle admin, auto-approve
        if user and user.role == "admin":
            auto_approve = True

        if user:
            # Mettre à jour les informations de l'utilisateur
            user.name = name
            user.picture = picture
            user.last_login = datetime.utcnow()
            # Auto-approve si pas déjà approuvé
            if auto_approve and not user.is_approved:
                user.is_approved = True
        else:
            # Créer un nouvel utilisateur
            user = User(
                google_id=google_id,
                email=email,
                name=name,
                picture=picture,
                role="user",
                is_active=True,
                is_approved=auto_approve,
                last_login=datetime.utcnow()
            )
            db.add(user)

        await db.commit()
        await db.refresh(user)
        
        # Si pas approuvé, rediriger vers page pending
        if not user.is_approved:
            return RedirectResponse(url=f"{settings.frontend_url}/login?status=pending")

        # Générer access token (15min) et refresh token (7j)
        access_token = TokenService.create_access_token(
            user_id=str(user.id),
            email=user.email,
            role=user.role
        )
        refresh_token = await TokenService.create_refresh_token(
            user_id=str(user.id),
            db=db
        )
        
        # Définir refresh token comme HTTP-Only cookie (sécurité XSS)
        response.set_cookie(
            key="refresh_token",
            value=refresh_token,
            httponly=True,
            secure=settings.environment == "production",  # HTTPS seulement en prod
            samesite="lax",
            max_age=settings.refresh_token_expire_days * 24 * 60 * 60  # 7 jours en secondes
        )

        # Rediriger vers le frontend avec l'access token en query param
        import json
        import urllib.parse
        
        user_data = {
            "id": str(user.id),
            "email": user.email,
            "name": user.name,
            "picture": user.picture or "",
            "role": user.role
        }
        user_json = urllib.parse.quote(json.dumps(user_data))
        
        redirect_url = f"{settings.frontend_url}/login?token={access_token}&user={user_json}"
        logger.info(f"Redirecting to: {redirect_url}")
        
        return RedirectResponse(url=redirect_url)

    except HTTPException:
        return RedirectResponse(url="http://localhost:3000/login?error=auth_failed")
    except Exception as e:
        logger.error(f"Erreur lors de l'authentification Google: {str(e)}")
        return RedirectResponse(url="http://localhost:3000/login?error=server_error")


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: User = Depends(get_current_user)
):
    """
    Récupère les informations de l'utilisateur connecté.
    
    Args:
        current_user: Utilisateur connecté (injecté par la dépendance)
        
    Returns:
        UserResponse contenant les infos de l'utilisateur
    """
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        name=current_user.name,
        picture=current_user.picture,
        role=current_user.role,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        last_login=current_user.last_login
    )
