"""Service pour l'authentification Google OAuth2."""
import httpx
from typing import Dict, Optional
from app.config import settings


class GoogleOAuthService:
    """Service pour gérer l'authentification Google OAuth2."""

    # URLs Google OAuth2
    GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
    GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
    GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"

    def __init__(self):
        """Initialise le service OAuth2."""
        self.client_id = settings.google_client_id
        self.client_secret = settings.google_client_secret
        self.redirect_uri = settings.google_redirect_uri

    def get_authorization_url(self) -> str:
        """
        Génère l'URL d'autorisation Google OAuth2.
        
        Returns:
            URL de redirection vers Google pour l'authentification
        """
        params = {
            "client_id": self.client_id,
            "redirect_uri": self.redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "consent",
        }
        
        # Construire l'URL avec les paramètres
        query_string = "&".join(f"{key}={value}" for key, value in params.items())
        return f"{self.GOOGLE_AUTH_URL}?{query_string}"

    async def exchange_code_for_token(self, code: str) -> Dict[str, str]:
        """
        Échange le code d'autorisation contre un access token.
        
        Args:
            code: Code d'autorisation reçu de Google
            
        Returns:
            Dictionnaire contenant l'access_token et autres infos
            
        Raises:
            httpx.HTTPError: En cas d'erreur lors de l'échange
        """
        data = {
            "code": code,
            "client_id": self.client_id,
            "client_secret": self.client_secret,
            "redirect_uri": self.redirect_uri,
            "grant_type": "authorization_code",
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(self.GOOGLE_TOKEN_URL, data=data)
            response.raise_for_status()
            return response.json()

    async def get_user_info(self, access_token: str) -> Dict[str, any]:
        """
        Récupère les informations de l'utilisateur depuis Google.
        
        Args:
            access_token: Token d'accès Google
            
        Returns:
            Dictionnaire contenant les infos utilisateur (email, name, picture, id)
            
        Raises:
            httpx.HTTPError: En cas d'erreur lors de la récupération
        """
        headers = {"Authorization": f"Bearer {access_token}"}

        async with httpx.AsyncClient() as client:
            response = await client.get(self.GOOGLE_USERINFO_URL, headers=headers)
            response.raise_for_status()
            return response.json()


google_oauth_service = GoogleOAuthService()
