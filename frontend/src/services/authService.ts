/**
 * Service d'authentification
 * Gère toutes les opérations liées à l'authentification Google OAuth2
 */

// Corrige le doublon /api si présent
let envApiUrl = import.meta.env.VITE_API_URL || '/api';
if (envApiUrl.endsWith('/api')) {
  envApiUrl = envApiUrl.replace(/\/api$/, '');
}
const API_BASE_URL = envApiUrl;

export interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
  role?: string;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

export const authService = {
  /**
   * Initialise la connexion Google (redirige vers Google)
   */
  loginWithGoogle(): void {
    window.location.href = `${API_BASE_URL}/api/v1/auth/google/login`;
  },

  /**
   * Gère le callback après authentification Google
   */
  async handleGoogleCallback(code: string): Promise<AuthResponse> {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/google/callback?code=${code}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Erreur lors de l\'authentification avec Google');
    }

    return response.json();
  },

  /**
   * Sauvegarde les informations d'authentification
   */
  saveAuth(token: string, user: User): void {
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_user', JSON.stringify(user));
  },

  /**
   * Récupère le token d'authentification
   */
  getToken(): string | null {
    return localStorage.getItem('auth_token');
  },

  /**
   * Récupère l'utilisateur connecté
   */
  getUser(): User | null {
    const userStr = localStorage.getItem('auth_user');
    if (!userStr) return null;
    
    try {
      return JSON.parse(userStr);
    } catch (error) {
      console.error('Erreur lors de la récupération de l\'utilisateur:', error);
      return null;
    }
  },

  /**
   * Déconnecte l'utilisateur
   */
  logout(): void {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  },

  /**
   * Vérifie si l'utilisateur est authentifié
   */
  isAuthenticated(): boolean {
    return !!this.getToken() && !!this.getUser();
  },
};
