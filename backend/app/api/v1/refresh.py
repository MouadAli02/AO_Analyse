"""
Refresh Token Endpoints
Handles token refresh and logout operations
"""
import logging
from fastapi import APIRouter, Depends, HTTPException, status, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.auth import TokenResponse, UserResponse
from app.services.token_service import TokenService
from app.core.dependencies import get_current_user
from app.models.user import User

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/refresh", response_model=TokenResponse)
async def refresh_access_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db)
):
    """
    Refresh access token using refresh token from HTTP-Only cookie.
    
    Implements token rotation for security:
    - Validates old refresh token
    - Revokes old refresh token
    - Issues new access + refresh tokens
    
    Args:
        request: Request object to read cookies
        response: Response object to set new cookie
        db: Database session
        
    Returns:
        TokenResponse with new access token
        
    Raises:
        HTTPException 401: If refresh token is invalid or expired
    """
    # Get refresh token from HTTP-Only cookie
    refresh_token = request.cookies.get("refresh_token")
    
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No refresh token provided"
        )
    
    # Rotate tokens (revoke old, create new)
    result = await TokenService.rotate_refresh_token(refresh_token, db)
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )
    
    new_access_token, new_refresh_token, user = result
    
    # Set new refresh token in HTTP-Only cookie
    from app.config import settings
    response.set_cookie(
        key="refresh_token",
        value=new_refresh_token,
        httponly=True,
        secure=settings.environment == "production",
        samesite="lax",
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60
    )
    
    logger.info(f"Token refreshed for user {user.email}")
    
    return TokenResponse(
        access_token=new_access_token,
        token_type="bearer",
        user=UserResponse(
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
    )


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Logout user by revoking refresh token.
    
    Args:
        request: Request to get refresh token
        response: Response to clear cookie
        db: Database session
        current_user: Authenticated user
        
    Returns:
        Success message
    """
    # Get refresh token from cookie
    refresh_token = request.cookies.get("refresh_token")
    
    if refresh_token:
        # Revoke the refresh token
        await TokenService.revoke_refresh_token(refresh_token, db)
    
    # Clear the HTTP-Only cookie
    response.delete_cookie(key="refresh_token")
    
    logger.info(f"User {current_user.email} logged out")
    
    return {"message": "Logged out successfully"}


@router.post("/logout-all")
async def logout_all_devices(
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Logout from all devices by revoking all refresh tokens.
    
    Args:
        response: Response to clear cookie
        db: Database session
        current_user: Authenticated user
        
    Returns:
        Number of sessions terminated
    """
    # Revoke all refresh tokens for the user
    count = await TokenService.revoke_all_user_tokens(str(current_user.id), db)
    
    # Clear the HTTP-Only cookie
    response.delete_cookie(key="refresh_token")
    
    logger.info(f"User {current_user.email} logged out from {count} devices")
    
    return {
        "message": f"Logged out from {count} device(s)",
        "sessions_terminated": count
    }
