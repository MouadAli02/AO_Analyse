/**
 * Token Expiration Checker
 * Vérifie périodiquement l'expiration du token et déconnecte automatiquement l'utilisateur
 */

import { authService } from '../services/authService';

let checkInterval: number | null = null;

/**
 * Démarre la vérification périodique du token (toutes les 60 secondes)
 */
export function startTokenExpirationCheck(): void {
  if (checkInterval) {
    return; // Déjà en cours
  }

  // Vérification immédiate
  checkTokenExpiration();

  // Puis toutes les 60 secondes
  checkInterval = window.setInterval(() => {
    checkTokenExpiration();
  }, 60000); // 60 secondes

  console.log('✓ Vérification d\'expiration du token activée');
}

/**
 * Arrête la vérification périodique
 */
export function stopTokenExpirationCheck(): void {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
    console.log('✓ Vérification d\'expiration du token désactivée');
  }
}

/**
 * Vérifie si le token est expiré et déconnecte si nécessaire
 */
function checkTokenExpiration(): void {
  if (!authService.isAuthenticated()) {
    // Token expiré ou invalide
    const currentPath = window.location.pathname;
    
    // Éviter les boucles infinies si on est déjà sur la page de login
    if (currentPath !== '/login' && currentPath !== '/') {
      console.warn('⚠️ Session expirée, redirection vers login');
      stopTokenExpirationCheck();
      window.location.href = '/login';
    }
  }
}
