import { useEffect, useState, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { CONFIG } from '../config';

interface LoginPageProps {
  onLoginSuccess: (token: string, user: any) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasProcessedAuth = useRef(false);

  useEffect(() => {
    // Ne traiter qu'une seule fois
    if (hasProcessedAuth.current) return;

    // Vérifier si on revient de Google avec un token
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    const userParam = urlParams.get('user');
    const errorParam = urlParams.get('error');
    const status = urlParams.get('status');

    // Compte en attente d'approbation
    if (status === 'pending') {
      setError('Votre compte est en attente d\'approbation par un administrateur. Vous recevrez un email une fois votre accès validé.');
      setIsLoading(false);
      hasProcessedAuth.current = true;
      return;
    }

    if (errorParam) {
      setError('Erreur lors de l\'authentification avec Google');
      setIsLoading(false);
      hasProcessedAuth.current = true;
      return;
    }

    if (token && userParam) {
      hasProcessedAuth.current = true;
      try {
        const user = JSON.parse(decodeURIComponent(userParam));
        
        // Stocker le token et l'utilisateur
        localStorage.setItem('auth_token', token);
        localStorage.setItem('auth_user', JSON.stringify(user));
        
        // Nettoyer l'URL
        window.history.replaceState({}, '', '/');
        
        // Notifier le parent
        onLoginSuccess(token, user);
      } catch (err) {
        setError('Erreur lors du traitement des données utilisateur');
        setIsLoading(false);
      }
    }
  }, [onLoginSuccess]);

  const handleGoogleLogin = () => {
    setIsLoading(true);
    setError(null);
    
    // Utiliser CONFIG pour la redirection OAuth
    window.location.href = `${CONFIG.API_BASE_URL}/auth/google/login`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Connexion en cours...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            {/* Logo */}
            <div className="w-20 h-20 rounded-full bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700 flex items-center justify-center shadow-md mx-auto mb-4">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="3" y="7" width="18" height="12" rx="2" fill="white"/>
                <path d="M3 9V7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2" fill="#e0e7ff"/>
                <rect x="3" y="7" width="18" height="12" rx="2" stroke="#bfdbfe" strokeWidth="1.5"/>
              </svg>
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
              AOO Gouvernance
            </h2>
            <p className="text-gray-600">
              Gestion des appels d'offres
            </p>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          <div className="space-y-4">
            <button
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-3 px-6 py-3 border border-gray-300 rounded-lg shadow-sm bg-white text-gray-700 font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Se connecter avec Google
            </button>

            <div className="text-center">
              <p className="text-sm text-gray-500">
                Utilisez votre compte Google pour accéder à l'application
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-gray-600">
          En vous connectant, vous acceptez nos conditions d'utilisation
        </p>
      </div>
    </div>
  );
}
