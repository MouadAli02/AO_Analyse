"""
Token Service - JWT Token Management
Handles access token and refresh token generation, validation, and revocation
"""
import secrets
from datetime import datetime, timedelta, UTC
from typing import Optional, Dict
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from app.config import settings
from app.models.refresh_token import RefreshToken
from app.models.user import User


class TokenService:
    """
    Service for managing JWT access and refresh tokens
    
    Architecture:
    - Access Token: Short-lived (15min), stored client-side
    - Refresh Token: Long-lived (7d), stored as HTTP-Only cookie
    - All refresh tokens stored in DB for revocation capability
    """
    
    @staticmethod
    def create_access_token(user_id: str, email: str, role: str) -> str:
        """
        Create a short-lived access token
        
        Args:
            user_id: UUID of the user
            email: User email
            role: User role (user/admin)
            
        Returns:
            JWT access token string
        """
        expire = datetime.now(UTC) + timedelta(minutes=settings.access_token_expire_minutes)
        
        payload = {
            "sub": str(user_id),
            "email": email,
            "role": role,
            "type": "access",
            "exp": expire,
            "iat": datetime.now(UTC)
        }
        
        return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    
    @staticmethod
    async def create_refresh_token(user_id: str, db: AsyncSession) -> str:
        """
        Create a long-lived refresh token and store it in database
        
        Args:
            user_id: UUID of the user
            db: Database session
            
        Returns:
            Refresh token string
        """
        # Generate cryptographically secure random token
        token = secrets.token_urlsafe(64)
        
        expires_at = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)
        
        # Store in database
        db_token = RefreshToken(
            token=token,
            user_id=user_id,
            expires_at=expires_at,
            revoked=False
        )
        db.add(db_token)
        await db.commit()
        
        return token
    
    @staticmethod
    def verify_access_token(token: str) -> Optional[Dict[str, str]]:
        """
        Verify and decode access token
        
        Args:
            token: JWT access token
            
        Returns:
            Decoded payload or None if invalid
        """
        try:
            payload = jwt.decode(
                token, 
                settings.jwt_secret_key, 
                algorithms=[settings.jwt_algorithm]
            )
            
            # Verify token type
            if payload.get("type") != "access":
                return None
                
            return payload
            
        except JWTError:
            return None
    
    @staticmethod
    async def verify_refresh_token(token: str, db: AsyncSession) -> Optional[RefreshToken]:
        """
        Verify refresh token against database
        
        Args:
            token: Refresh token string
            db: Database session
            
        Returns:
            RefreshToken object or None if invalid/revoked/expired
        """
        # Query database for token
        result = await db.execute(
            select(RefreshToken)
            .where(RefreshToken.token == token)
            .where(RefreshToken.revoked == False)
        )
        db_token = result.scalar_one_or_none()
        
        if not db_token:
            return None
        
        # Check expiration
        if db_token.expires_at < datetime.now(UTC):
            return None
        
        return db_token
    
    @staticmethod
    async def revoke_refresh_token(token: str, db: AsyncSession) -> bool:
        """
        Revoke a specific refresh token
        
        Args:
            token: Refresh token to revoke
            db: Database session
            
        Returns:
            True if revoked, False if not found
        """
        result = await db.execute(
            select(RefreshToken).where(RefreshToken.token == token)
        )
        db_token = result.scalar_one_or_none()
        
        if db_token:
            db_token.revoked = True
            await db.commit()
            return True
        
        return False
    
    @staticmethod
    async def revoke_all_user_tokens(user_id: str, db: AsyncSession) -> int:
        """
        Revoke all refresh tokens for a user (logout from all devices)
        
        Args:
            user_id: User UUID
            db: Database session
            
        Returns:
            Number of tokens revoked
        """
        result = await db.execute(
            select(RefreshToken)
            .where(RefreshToken.user_id == user_id)
            .where(RefreshToken.revoked == False)
        )
        tokens = result.scalars().all()
        
        for token in tokens:
            token.revoked = True
        
        await db.commit()
        return len(tokens)
    
    @staticmethod
    async def cleanup_expired_tokens(db: AsyncSession) -> int:
        """
        Delete expired tokens from database (maintenance task)
        
        Args:
            db: Database session
            
        Returns:
            Number of tokens deleted
        """
        result = await db.execute(
            delete(RefreshToken).where(
                RefreshToken.expires_at < datetime.now(UTC)
            )
        )
        await db.commit()
        return result.rowcount
    
    @staticmethod
    async def rotate_refresh_token(
        old_token: str, 
        db: AsyncSession
    ) -> Optional[tuple[str, str, User]]:
        """
        Rotate refresh token (revoke old, create new)
        Used during token refresh to maintain security
        
        Args:
            old_token: Current refresh token
            db: Database session
            
        Returns:
            Tuple of (new_access_token, new_refresh_token, user) or None if invalid
        """
        # Verify old token
        db_token = await TokenService.verify_refresh_token(old_token, db)
        if not db_token:
            return None
        
        # Get user
        result = await db.execute(
            select(User).where(User.id == db_token.user_id)
        )
        user = result.scalar_one_or_none()
        
        if not user or not user.is_active:
            return None
        
        # Revoke old token
        db_token.revoked = True
        
        # Create new tokens
        new_access_token = TokenService.create_access_token(
            str(user.id), 
            user.email, 
            user.role
        )
        new_refresh_token = await TokenService.create_refresh_token(
            str(user.id), 
            db
        )
        
        return (new_access_token, new_refresh_token, user)
