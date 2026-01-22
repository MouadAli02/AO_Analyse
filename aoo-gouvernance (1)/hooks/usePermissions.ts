import { useState, useEffect } from 'react';
import { CONFIG } from '../config';

export interface AOPermission {
  id: string;
  user_id: string;
  ao_id: string;
  can_view: boolean;
  can_edit: boolean;
}

/**
 * Hook pour récupérer les permissions de l'utilisateur courant pour un AO spécifique
 */
export function usePermissions(aoId: string | undefined) {
  const [permissions, setPermissions] = useState<AOPermission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPermissions = async () => {
      if (!aoId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const token = localStorage.getItem('auth_token');
        if (!token) {
          setPermissions(null);
          setLoading(false);
          return;
        }

        // Décoder le JWT pour vérifier si l'utilisateur est admin
        const payload = JSON.parse(atob(token.split('.')[1]));
        const userRole = payload.role;

        // Si admin, donner tous les droits sans faire d'appel API
        if (userRole === 'admin') {
          setPermissions({
            id: 'admin-virtual',
            user_id: payload.sub,
            ao_id: aoId,
            can_view: true,
            can_edit: true,
          });
          setLoading(false);
          return;
        }

        // Utiliser l'endpoint public /my/permissions au lieu de l'endpoint admin
        const response = await fetch(
          `${CONFIG.API_BASE_URL}/my/permissions`,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          if (response.status === 404) {
            // Pas de permissions trouvées
            setPermissions(null);
          } else {
            throw new Error('Erreur lors de la récupération des permissions');
          }
          setLoading(false);
          return;
        }

        const data = await response.json();
        
        // Trouver la permission pour cet AO spécifique
        const aoPermission = data.find((p: AOPermission) => p.ao_id === aoId);
        setPermissions(aoPermission || null);
      } catch (err) {
        console.error('Erreur lors de la récupération des permissions:', err);
        setError(err instanceof Error ? err.message : 'Erreur inconnue');
        setPermissions(null);
      } finally {
        setLoading(false);
      }
    };

    fetchPermissions();
  }, [aoId]);

  return { permissions, loading, error };
}

/**
 * Hook simplifié qui retourne directement les flags de permission
 */
export function useAOPermissions(aoId: string | undefined) {
  const { permissions, loading, error } = usePermissions(aoId);

  return {
    loading,
    error,
    // Permissions simplifiées
    canView: permissions?.can_view ?? false,
    canEdit: permissions?.can_edit ?? false,
    hasAnyPermission: !!permissions,
  };
}
