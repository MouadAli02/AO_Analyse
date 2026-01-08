/**
 * Utilitaires pour les requêtes API
 * Gère les appels HTTP avec authentification automatique
 */

import { authService } from '../services/authService';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export interface ApiResponse<T> {
  data: T | null;
  error: { code: string; message: string } | null;
}

/**
 * Helper pour effectuer des requêtes API avec gestion automatique du token
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const token = authService.getToken();

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      // Si erreur 401, déconnecter l'utilisateur
      if (response.status === 401) {
        authService.logout();
        window.location.href = '/login';
      }

      return {
        data: null,
        error: data.error || { code: 'API_ERROR', message: 'Erreur API' },
      };
    }

    return data;
  } catch (error) {
    console.error('API request failed:', error);
    return {
      data: null,
      error: { code: 'NETWORK_ERROR', message: 'Erreur de connexion au serveur' },
    };
  }
}

/**
 * Helper pour effectuer des requêtes de type multipart/form-data
 */
export async function apiUpload<T>(
  endpoint: string,
  formData: FormData
): Promise<ApiResponse<T>> {
  try {
    const token = authService.getToken();

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        authService.logout();
        window.location.href = '/login';
      }

      return {
        data: null,
        error: data.error || { code: 'UPLOAD_ERROR', message: 'Erreur lors de l\'upload' },
      };
    }

    return { data, error: null };
  } catch (error) {
    console.error('Upload failed:', error);
    return {
      data: null,
      error: { code: 'NETWORK_ERROR', message: 'Erreur de connexion au serveur' },
    };
  }
}
