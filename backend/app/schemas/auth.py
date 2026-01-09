"""Schémas Pydantic pour l'authentification."""
from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional


class UserBase(BaseModel):
    """Schéma de base pour un utilisateur."""
    email: EmailStr
    name: str
    picture: Optional[str] = None


class UserCreate(UserBase):
    """Schéma pour créer un utilisateur."""
    google_id: str


class UserResponse(UserBase):
    """Schéma de réponse pour un utilisateur."""
    id: str
    role: str
    is_active: bool
    is_approved: bool
    created_at: datetime
    last_login: Optional[datetime] = None

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    """
    Schéma de réponse pour l'authentification.
    
    Contient access token (JWT court 15min) et refresh token (longue durée 7j).
    Le refresh token sera défini comme HTTP-Only cookie.
    """
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class TokenData(BaseModel):
    """Schéma pour les données décodées du token."""
    user_id: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
