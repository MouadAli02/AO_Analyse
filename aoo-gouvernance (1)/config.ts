

// Configuration globale de l'application
// Les valeurs viennent des variables d'environnement Vite

// Déterminer l'URL de base de l'API
function getApiBaseUrl(): string {
  // En production, utiliser VITE_API_URL (ex: https://api.mondomaine.com)
  // En dev, fallback vers localhost
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  
  // S'assurer qu'on n'a pas de double /api/v1
  if (baseUrl.endsWith('/api/v1')) {
    return baseUrl;
  }
  if (baseUrl.endsWith('/')) {
    return `${baseUrl}api/v1`;
  }
  return `${baseUrl}/api/v1`;
}

export const CONFIG = {
  // URL de l'API backend (avec /api/v1)
  API_BASE_URL: getApiBaseUrl(),
  
  // URL de base sans /api/v1 (pour OAuth redirect)
  API_ROOT_URL: (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/api\/v1\/?$/, ''),
  
  // Délais pour les timeouts (sécurité contre les requêtes infinies)
  API_TIMEOUT: 30000,
  
  // Flag pour utiliser les données mockées
  USE_MOCK_DATA: false,
  
  // Environnement
  IS_PRODUCTION: import.meta.env.PROD,
  IS_DEVELOPMENT: import.meta.env.DEV,
};
