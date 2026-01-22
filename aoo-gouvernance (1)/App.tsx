
import React, { useState, useMemo, useEffect } from 'react';
import { AOData } from './types';
import { AODashboard } from './components/AODashboard';
import { AODetail } from './components/AODetail';
import { LoginPage } from './components/LoginPage';
import { AdminUsersPage } from './components/AdminUsersPage';
import { PermissionsPageNew } from './components/PermissionsPageNew';
import { StatsDashboard } from './components/StatsDashboard';
import { useAO } from './hooks/useAO';
import { LoadingScreen, ErrorScreen } from './components/ui/Loading';

const App: React.FC = () => {
  // État d'authentification
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Vérifier l'authentification au démarrage
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    const storedUser = localStorage.getItem('auth_user');
    
    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
        setIsAuthenticated(true);
      } catch (error) {
        console.error('Erreur lors de la récupération de l\'utilisateur:', error);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
      }
    }
    
    setAuthChecking(false);
  }, []);

  const handleLoginSuccess = (token: string, userData: any) => {
    setUser(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setUser(null);
    setIsAuthenticated(false);
  };

  // Si on vérifie l'authentification, afficher un écran de chargement
  if (authChecking) {
    return <LoadingScreen />;
  }

  // Si non authentifié, afficher la page de login
  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  // Utilisation du Custom Hook pour la gestion des données (seulement si authentifié)
  return <AuthenticatedApp user={user} onLogout={handleLogout} />;
};

const AuthenticatedApp: React.FC<{ user: any; onLogout: () => void }> = ({ user, onLogout }) => {
  const { aos, loading, error, refreshAOs, updateAO, updateAOLocal } = useAO();
  
  const [currentView, setCurrentView] = useState<'dashboard' | 'detail' | 'admin-users' | 'admin-permissions' | 'stats'>('dashboard');
  const [selectedAOId, setSelectedAOId] = useState<string | null>(null);

  // Charger l'AO depuis l'URL au démarrage
  useEffect(() => {
    const path = window.location.pathname;
    
    // Vérifier si c'est la route admin/users
    if (path === '/admin/users') {
      setCurrentView('admin-users');
      return;
    }
    
    // Vérifier si c'est la route admin/permissions
    if (path === '/admin/permissions') {
      setCurrentView('admin-permissions');
      return;
    }
    
    // Vérifier si c'est la route stats
    if (path === '/stats') {
      setCurrentView('stats');
      return;
    }
    
    // Format attendu: /{ao_id}
    if (path && path !== '/' && aos.length > 0) {
      const aoId = path.substring(1); // Enlever le "/" du début
      const ao = aos.find(a => a.id === aoId);
      if (ao) {
        setSelectedAOId(aoId);
        setCurrentView('detail');
      }
    }
  }, [aos]);

  // Gérer la navigation back/forward du navigateur
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path === '/' || path === '') {
        setSelectedAOId(null);
        setCurrentView('dashboard');
      } else if (path === '/admin/users') {
        setCurrentView('admin-users');
      } else if (path === '/admin/permissions') {
        setCurrentView('admin-permissions');
      } else if (path === '/stats') {
        setCurrentView('stats');
      } else {
        const aoId = path.substring(1);
        const ao = aos.find(a => a.id === aoId);
        if (ao) {
          setSelectedAOId(aoId);
          setCurrentView('detail');
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [aos]);

  // Calcul mémorisé pour trouver l'AO actif
  const selectedAO = useMemo(() => 
    aos.find(a => a.id === selectedAOId) || null,
  [aos, selectedAOId]);

  const handleSelectAO = (ao: AOData) => {
    if (ao.id) {
      setSelectedAOId(ao.id);
      setCurrentView('detail');
      // Changer l'URL sans recharger la page
      window.history.pushState({}, '', `/${ao.id}`);
      window.scrollTo(0, 0);
    }
  };

  const handleBack = () => {
    setSelectedAOId(null);
    setCurrentView('dashboard');
    // Retourner à la page d'accueil
    window.history.pushState({}, '', '/');
  };

  const handleDeleteAO = (aoId: string) => {
    // Rafraîchir la liste des AOs après suppression
    refreshAOs();
    // Si on était sur la page détail de cet AO, retourner au dashboard
    if (selectedAOId === aoId) {
      handleBack();
    }
  };

  const handleShowAdminUsers = () => {
    setCurrentView('admin-users');
    window.history.pushState({}, '', '/admin/users');
  };

  const handleShowAdminPermissions = () => {
    setCurrentView('admin-permissions');
    window.history.pushState({}, '', '/admin/permissions');
  };

  const handleShowStats = () => {
    setCurrentView('stats');
    window.history.pushState({}, '', '/stats');
  };

  // Gestion des états UI globaux
  if (loading) {
    return <LoadingScreen />;
  }

  if (error) {
    return <ErrorScreen message={error} onRetry={refreshAOs} />;
  }

  return (
    <>
      {currentView === 'dashboard' && (
        <AODashboard 
          aos={aos} 
          onSelect={handleSelectAO}
          onDelete={handleDeleteAO}
          user={user}
          onLogout={onLogout}
          onShowAdminUsers={user?.role === 'admin' ? handleShowAdminUsers : undefined}
          onShowAdminPermissions={user?.role === 'admin' ? handleShowAdminPermissions : undefined}
          onShowStats={user?.role === 'admin' ? handleShowStats : undefined}
        />
      )}
      
      {currentView === 'detail' && selectedAO && (
        <AODetail 
          data={selectedAO} 
          onBack={handleBack} 
          onUpdate={updateAO}
          onUpdateLocal={updateAOLocal}
        />
      )}

      {currentView === 'admin-users' && (
        <AdminUsersPage onBack={handleBack} />
      )}

      {currentView === 'admin-permissions' && (
        <PermissionsPageNew onBack={handleBack} />
      )}

      {currentView === 'stats' && (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header avec bouton retour */}
            <div className="mb-6">
              <button
                onClick={handleBack}
                className="text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-2 transition-colors"
              >
                ← Retour au tableau de bord
              </button>
            </div>
            
            <StatsDashboard 
              aos={aos} 
              onSelectAO={(ao) => {
                if (ao.id) {
                  setSelectedAOId(ao.id);
                  setCurrentView('detail');
                  window.history.pushState({}, '', `/${ao.id}`);
                }
              }}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default App;
