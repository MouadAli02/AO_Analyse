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
from app.models.user import User


class TokenService:
    """
    Service for managing JWT access tokens only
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
    
