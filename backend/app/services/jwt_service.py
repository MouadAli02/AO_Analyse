"""Service pour la gestion des tokens JWT."""
from datetime import datetime, timedelta
from typing import Optional
import jwt
from app.config import settings

# Algorithme de chiffrement
ALGORITHM = "HS256"


class JWTService:
    """Service pour créer et valider les tokens JWT."""

    @staticmethod
    def create_access_token(
        user_id: str,
        email: str,
        expires_delta: Optional[timedelta] = None
    ) -> str:
        """
        Crée un token JWT pour l'utilisateur.
        
        Args:
            user_id: ID de l'utilisateur
            email: Email de l'utilisateur
            expires_delta: Durée de validité du token (défaut: 7 jours)
            
        Returns:
            Token JWT encodé
        """
        if expires_delta is None:
            expires_delta = timedelta(days=7)
        
        expire = datetime.utcnow() + expires_delta
        
        payload = {
            "sub": user_id,
            "email": email,
            "exp": expire,
            "iat": datetime.utcnow(),
        }
        
        encoded_jwt = jwt.encode(
            payload,
            settings.secret_key,
            algorithm=ALGORITHM
        )
        
        return encoded_jwt

    @staticmethod
    def decode_token(token: str) -> dict:
        """
        Décode et valide un token JWT.
        
        Args:
            token: Token JWT à décoder
            
        Returns:
            Payload du token
            
        Raises:
            jwt.ExpiredSignatureError: Si le token a expiré
            jwt.InvalidTokenError: Si le token est invalide
        """
        try:
            payload = jwt.decode(
                token,
                settings.secret_key,
                algorithms=[ALGORITHM]
            )
            return payload
        except jwt.ExpiredSignatureError:
            raise jwt.ExpiredSignatureError("Token expiré")
        except jwt.InvalidTokenError:
            raise jwt.InvalidTokenError("Token invalide")

    @staticmethod
    def verify_token(token: str) -> Optional[dict]:
        """
        Vérifie la validité d'un token et retourne le payload.
        
        Args:
            token: Token JWT à vérifier
            
        Returns:
            Payload si valide, None sinon
        """
        try:
            return JWTService.decode_token(token)
        except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
            return None


jwt_service = JWTService()
