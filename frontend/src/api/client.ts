/**
 * Client API pour communiquer avec le backend
 * Remplace Supabase - toute la logique DB est maintenant côté backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Types
export type Status = 'brouillon' | 'en_preparation' | 'soumis' | 'en_evaluation' | 'gagne' | 'perdu' | 'abandonne';

export interface AppelOffre {
  id: string;
  title: string;
  client: string | null;
  dateLimiteDepot: string | null;
  budget: string | null;
  status: Status;
  jsonData: any;
  notes: string;
  createdAt: string;
  updatedAt: string;
  // Aliases pour compatibilité avec l'ancien format (optionnel, à supprimer si non utilisés)
  numero_ao?: string | null;
  date_limite_depot?: string | null;
  json_data?: any;
  created_at?: string;
  updated_at?: string;
}

interface ApiResponse<T> {
  data: T | null;
  error: { code: string; message: string } | null;
}

// Helper pour les requêtes
async function apiRequest<T>(
  endpoint: string, 
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    const data = await response.json();
    
    if (!response.ok) {
      return { 
        data: null, 
        error: data.error || { code: 'API_ERROR', message: 'Erreur API' } 
      };
    }

    return data;
  } catch (error) {
    console.error('API request failed:', error);
    return { 
      data: null, 
      error: { code: 'NETWORK_ERROR', message: 'Erreur de connexion au serveur' } 
    };
  }
}

// Normaliser les données (camelCase <-> snake_case)
function normalizeAppelOffre(ao: any): AppelOffre {
  return {
    ...ao,
    // Aliases pour compatibilité
    client: ao.client,
    numero_ao: ao.numeroAo,
    date_limite_depot: ao.dateLimiteDepot,
    json_data: ao.jsonData,
    created_at: ao.createdAt,
    updated_at: ao.updatedAt,
  };
}

// API Client
export const api = {
  // Appels d'offres
  appelsOffres: {
    // Liste tous les appels d'offres
    async getAll(): Promise<ApiResponse<AppelOffre[]>> {
      const response = await apiRequest<AppelOffre[]>('/appels-offres');
      if (response.data) {
        response.data = response.data.map(normalizeAppelOffre);
      }
      return response;
    },

    // Récupère un appel d'offres par ID
    async getById(id: string): Promise<ApiResponse<AppelOffre>> {
      const response = await apiRequest<AppelOffre>(`/appels-offres/${id}`);
      if (response.data) {
        response.data = normalizeAppelOffre(response.data);
      }
      return response;
    },

    // Récupère un appel d'offres par numéro
    async getByNumero(numeroAo: string): Promise<ApiResponse<AppelOffre>> {
      const response = await apiRequest<AppelOffre>(`/appels-offres/numero/${encodeURIComponent(numeroAo)}`);
      if (response.data) {
        response.data = normalizeAppelOffre(response.data);
      }
      return response;
    },

    // Crée un nouvel appel d'offres
    async create(appelOffre: Partial<AppelOffre>): Promise<ApiResponse<AppelOffre>> {
      const response = await apiRequest<AppelOffre>('/appels-offres', {
        method: 'POST',
        body: JSON.stringify(appelOffre),
      });
      if (response.data) {
        response.data = normalizeAppelOffre(response.data);
      }
      return response;
    },

    // Met à jour un appel d'offres
    async update(id: string, updates: Partial<AppelOffre>): Promise<ApiResponse<AppelOffre>> {
      const response = await apiRequest<AppelOffre>(`/appels-offres/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      if (response.data) {
        response.data = normalizeAppelOffre(response.data);
      }
      return response;
    },

    // Supprime un appel d'offres
    async delete(id: string): Promise<ApiResponse<{ id: string }>> {
      return apiRequest(`/appels-offres/${id}`, {
        method: 'DELETE',
      });
    },

    // Met à jour le statut
    async updateStatus(id: string, status: Status): Promise<ApiResponse<AppelOffre>> {
      const response = await apiRequest<AppelOffre>(`/appels-offres/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (response.data) {
        response.data = normalizeAppelOffre(response.data);
      }
      return response;
    },

    // Vérifie si un numéro AO existe déjà
    async checkNumeroExists(numeroAo: string): Promise<boolean> {
      const response = await apiRequest<AppelOffre>(`/appels-offres/numero/${encodeURIComponent(numeroAo)}`);
      return response.data !== null;
    },
  },

  // Documents
  documents: {
    // Met à jour les documents d'une enveloppe
    async updateEnveloppe(appelOffreId: string, enveloppeIndex: number, documents: any[]): Promise<ApiResponse<AppelOffre>> {
      return apiRequest(`/documents/${appelOffreId}/enveloppe`, {
        method: 'PUT',
        body: JSON.stringify({ enveloppeIndex, documents }),
      });
    },

    // Ajoute un document à une enveloppe
    async addDocument(appelOffreId: string, enveloppeIndex: number, document: any): Promise<ApiResponse<AppelOffre>> {
      return apiRequest(`/documents/${appelOffreId}/enveloppe/${enveloppeIndex}`, {
        method: 'POST',
        body: JSON.stringify(document),
      });
    },

    // Supprime un document
    async deleteDocument(appelOffreId: string, enveloppeIndex: number, documentId: string): Promise<ApiResponse<AppelOffre>> {
      return apiRequest(`/documents/${appelOffreId}/enveloppe/${enveloppeIndex}/${documentId}`, {
        method: 'DELETE',
      });
    },
  },

  // Health check
  async health(): Promise<{ status: string; timestamp: string; version: string }> {
    const response = await fetch(`${API_BASE_URL}/health`);
    return response.json();
  },
};

// Export pour compatibilité avec l'ancien code
export default api;
