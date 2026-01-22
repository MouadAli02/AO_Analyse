
import { useState, useEffect, useCallback } from 'react';
import { AOData } from '../types';
import { aoService, ApiError } from '../services/api';

interface UseAOReturn {
  aos: AOData[];
  loading: boolean;
  error: string | null;
  refreshAOs: () => Promise<void>;
  updateAO: (updatedAO: AOData) => Promise<void>;
  updateAOLocal: (updatedAO: AOData) => void;
}

export const useAO = (): UseAOReturn => {
  const [aos, setAos] = useState<AOData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Fonction pour charger les données
  const fetchAOs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await aoService.getAll();
      setAos(data);
    } catch (err) {
      console.error(err);
      if (err instanceof ApiError) {
        setError(`Erreur API (${err.status}): ${err.message}`);
      } else {
        setError("Une erreur inattendue est survenue lors du chargement des données.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Chargement initial
  useEffect(() => {
    fetchAOs();
  }, [fetchAOs]);

  // Fonction pour mettre à jour un AO localement uniquement (pas de backend)
  const updateAOLocal = (updatedAO: AOData) => {
    setAos(prev => prev.map(a => 
      a.id === updatedAO.id 
        ? updatedAO 
        : a
    ));
  };

  // Fonction pour mettre à jour un AO (Optimistic UI update possible ici)
  const updateAO = async (updatedAO: AOData) => {
    try {
      // Optimistic update (mise à jour visuelle immédiate)
      setAos(prev => prev.map(a => 
        a.id === updatedAO.id 
          ? updatedAO 
          : a
      ));

      // Appel réel au backend
      await aoService.update(updatedAO);
    } catch (err) {
      // Rollback en cas d'erreur
      setError("Impossible de sauvegarder les modifications.");
      fetchAOs(); // On recharge les données réelles
    }
  };

  return {
    aos,
    loading,
    error,
    refreshAOs: fetchAOs,
    updateAO,
    updateAOLocal
  };
};
