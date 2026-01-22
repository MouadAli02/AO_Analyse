import { useState, useRef, useEffect } from 'react';
import { LogOut, User, Shield, Lock } from 'lucide-react';

interface UserMenuProps {
  user: {
    name: string;
    email: string;
    picture?: string;
    role?: string;
  };
  onLogout: () => void;
  onShowAdminUsers?: () => void;
  onShowAdminPermissions?: () => void;
}

export function UserMenu({ user, onLogout, onShowAdminUsers, onShowAdminPermissions }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Fermer le menu si on clique à l'extérieur
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
      >
        {user.picture ? (
          <img
            src={user.picture}
            alt={user.name}
            className="w-8 h-8 rounded-full"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
            <User className="w-5 h-5 text-white" />
          </div>
        )}
        <div className="text-left hidden md:block">
          <div className="text-sm font-medium text-gray-900">{user.name}</div>
          {user.role && (
            <div className="text-xs text-gray-500 capitalize">{user.role}</div>
          )}
        </div>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
          <div className="px-4 py-3 border-b border-gray-100">
            <div className="text-sm font-medium text-gray-900">{user.name}</div>
            <div className="text-xs text-gray-500 mt-1">{user.email}</div>
            {user.role && (
              <div className="mt-2">
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize">
                  {user.role}
                </span>
              </div>
            )}
          </div>
          
          {onShowAdminUsers && user.role === 'admin' && (
            <button
              onClick={() => {
                setIsOpen(false);
                onShowAdminUsers();
              }}
              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
            >
              <Shield className="w-4 h-4" />
              Gérer les utilisateurs
            </button>
          )}
          
          {onShowAdminPermissions && user.role === 'admin' && (
            <button
              onClick={() => {
                setIsOpen(false);
                onShowAdminPermissions();
              }}
              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2 border-b border-gray-100"
            >
              <Lock className="w-4 h-4" />
              Gérer les permissions
            </button>
          )}
          
          <button
            onClick={() => {
              setIsOpen(false);
              onLogout();
            }}
            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
