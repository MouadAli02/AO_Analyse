import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogOut, User, Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  return (
    <nav className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700 text-white px-0 py-3 shadow-lg w-full border-b border-blue-800">
      <div className="flex items-center justify-between pl-8 pr-4">
        <div className="flex items-center gap-4">
          {/* Logo dossier + texte cliquables */}
          <div
            className="flex items-center gap-2 cursor-pointer select-none"
            onClick={() => navigate('/')}
            title="Aller au tableau de bord"
          >
            <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-md">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="3" y="7" width="18" height="12" rx="2" fill="#2563eb"/>
                <path d="M3 9V7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2" fill="#3b82f6"/>
                <rect x="3" y="7" width="18" height="12" rx="2" stroke="#1e40af" strokeWidth="1.5"/>
              </svg>
            </div>
            <span className="text-2xl font-extrabold tracking-tight font-sans drop-shadow-sm hover:text-blue-200 transition-colors duration-200 flex items-center h-11">
              AOO Gouvernance
            </span>
          </div>
        </div>

        {/* Profil utilisateur */}
        {user && (
          <div className="relative">
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                <User className="h-5 w-5" />
              </div>
              <div className="text-left hidden md:block">
                <p className="text-sm font-medium">{user.name}</p>
                <p className="text-xs text-white/70">{user.email}</p>
              </div>
            </button>

            {/* Dropdown menu */}
            {showDropdown && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-xl py-2 z-50">
                <div className="px-4 py-3 border-b border-gray-200">
                  <p className="text-sm font-medium text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  {user.role === 'admin' && (
                    <span className="inline-block mt-1 px-2 py-0.5 bg-purple-100 text-purple-800 text-xs font-medium rounded">
                      Admin
                    </span>
                  )}
                </div>
                {user.role === 'admin' && (
                  <button
                    onClick={() => {
                      setShowDropdown(false);
                      navigate('/admin/users');
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4" />
                    Gestion utilisateurs
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  Se déconnecter
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
