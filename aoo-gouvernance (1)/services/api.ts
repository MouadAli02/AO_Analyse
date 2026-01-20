

import { AOData } from '../types';
import { mockAOs } from '../data';
import { CONFIG } from '../config';

// Classe d'erreur personnalisée pour mieux gérer les retours API
export class ApiError extends Error {
  constructor(public message: string, public status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

// Interface pour les options de la fonction client
interface ClientConfig extends Omit<RequestInit, 'body'> {
  body?: any;
}

// Fonction générique pour les appels fetch sécurisés
async function client<T>(endpoint: string, { body, ...customConfig }: ClientConfig = {}): Promise<T> {
  // Récupérer le token JWT depuis le localStorage (si authentification activée)
  const token = localStorage.getItem('auth_token');
  
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  
  // Ajouter le token d'authentification si disponible
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const config: RequestInit = {
    method: body ? 'POST' : 'GET',
    ...customConfig,
    headers: {
      ...headers,
      ...customConfig.headers,
    },
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/${endpoint}`, config);
    
    // Gérer l'expiration du token ou utilisateur supprimé (401 Unauthorized)
    if (response.status === 401) {
      // Nettoyer le localStorage
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      
      // Rediriger vers la page de login
      window.location.href = '/';
      
      throw new ApiError('Session expirée ou compte supprimé. Redirection...', 401);
    }
    
    // Gérer l'utilisateur inactif ou non approuvé (403 Forbidden)
    if (response.status === 403) {
      const errorData = await response.json().catch(() => ({}));
      
      // Si le compte est désactivé ou révoqué, déconnecter
      if (errorData.detail?.includes('inactif') || errorData.detail?.includes('approbation')) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        window.location.href = '/';
      }
      
      throw new ApiError(errorData.detail || 'Accès refusé', 403);
    }
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(
        errorData.detail || errorData.message || 'Erreur lors de la requête API', 
        response.status
      );
    }
    
    // Handle empty response for 204 No Content
    if (response.status === 204) {
      return {} as T;
    }
    
    const data = await response.json();
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Erreur réseau ou autre
    throw new ApiError('Erreur de connexion au serveur', 0);
  }
}

// Service AO : Interface entre le front et le back
export const aoService = {
  // Récupérer tous les AO
  getAll: async (): Promise<AOData[]> => {
    if (CONFIG.USE_MOCK_DATA) {
      return new Promise((resolve) => {
        setTimeout(() => resolve([...mockAOs]), 800); 
      });
    }
    // Route API: GET /api/v1/appels-offres
    const response = await client<{ data: AOData[], error: any }>('appels-offres');
    return response.data || [];
  },

  // Récupérer un AO par son ID ou Numéro
  getByNumero: async (numero: string): Promise<AOData | undefined> => {
    if (CONFIG.USE_MOCK_DATA) {
      return new Promise((resolve) => {
        setTimeout(() => {
            const ao = mockAOs.find(a => a.informations_generales.numero_ao === numero);
            resolve(ao);
        }, 500);
      });
    }
    // Route API: GET /api/v1/appels-offres/numero/{numeroAo}
    try {
      const response = await client<{ data: any, error: any }>(`appels-offres/numero/${encodeURIComponent(numero)}`);
      if (response.error || !response.data) {
        console.warn('AO non trouvé:', numero);
        return undefined;
      }
      // Le backend retourne un format avec jsonData ou json_data
      const ao = response.data;
      return ao.jsonData || ao.json_data || ao;
    } catch (error) {
      console.error('Erreur lors de la récupération de l\'AO:', error);
      return undefined;
    }
  },
  
  // Récupérer un AO par son ID technique
  getById: async (id: string): Promise<AOData> => {
    if (CONFIG.USE_MOCK_DATA) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
            const ao = mockAOs.find(a => a.id === id || a.informations_generales.numero_ao === id);
            if (ao) resolve(ao);
            else reject(new ApiError("AO non trouvé (Mock)", 404));
        }, 500);
      });
    }
    // Route API: GET /api/v1/appels-offres/{id}
    const response = await client<{ data: any, error: any }>(`appels-offres/${id}`);
    if (response.error || !response.data) {
      throw new ApiError('AO non trouvé', 404);
    }
    const ao = response.data;
    return ao.jsonData || ao.json_data || ao;
  },

  // Mettre à jour un AO
  update: async (ao: AOData): Promise<AOData> => {
    if (CONFIG.USE_MOCK_DATA) {
      return new Promise((resolve) => {
        setTimeout(() => resolve(ao), 600);
      });
    }
    if (!ao.id) {
       throw new ApiError("L'ID est manquant pour la mise à jour");
    }
    // Route API: PUT /api/v1/appels-offres/{id}
    const response = await client<{ data: any, error: any }>(`appels-offres/${ao.id}`, {
      method: 'PUT',
      body: { jsonData: ao },
    });
    if (response.error) {
      throw new ApiError(response.error.message || 'Erreur lors de la mise à jour', 400);
    }
    return ao;
  },

  // Mettre à jour le statut uniquement
  updateStatus: async (id: string, status: string): Promise<void> => {
    if (CONFIG.USE_MOCK_DATA) return;
    // Route API: PATCH /api/v1/appels-offres/{id}/status
    await client<{ data: any, error: any }>(`appels-offres/${id}/status`, {
      method: 'PATCH',
      body: { status }
    });
  },

  // Créer un nouvel AO
  create: async (aoData: Partial<AOData>): Promise<AOData> => {
    if (CONFIG.USE_MOCK_DATA) {
      return new Promise((resolve) => {
        const newAO = { ...aoData, id: `ao_${Date.now()}` } as AOData;
        setTimeout(() => resolve(newAO), 600);
      });
    }
    // Route API: POST /api/v1/appels-offres
    const response = await client<{ data: any, error: any }>('appels-offres', {
      method: 'POST',
      body: { json_data: aoData }
    });
    if (response.error) {
      throw new ApiError(response.error.message || 'Erreur lors de la création', 400);
    }
    return response.data;
  },

  // Supprimer un AO
  delete: async (id: string): Promise<void> => {
    if (CONFIG.USE_MOCK_DATA) return;
    // Route API: DELETE /api/v1/appels-offres/{id}
    await client<{ data: any, error: any }>(`appels-offres/${id}`, {
      method: 'DELETE'
    });
  },

  // Mettre à jour uniquement les données JSON
  updateJsonData: async (id: string, jsonData: any): Promise<void> => {
    if (CONFIG.USE_MOCK_DATA) return;
    // Route API: PATCH /api/v1/appels-offres/{id}/json-data
    await client<{ data: any, error: any }>(`appels-offres/${id}/json-data`, {
      method: 'PATCH',
      body: { json_data: jsonData }
    });
  },

  // Mettre à jour un chemin précis dans le JSON
  updateJsonPath: async (id: string, path: string, value: any): Promise<void> => {
    if (CONFIG.USE_MOCK_DATA) return;
    // Route API: PATCH /api/v1/appels-offres/{id}/json-data
    await client<{ data: any, error: any }>(`appels-offres/${id}/json-data`, {
      method: 'PATCH',
      body: { path, value }
    });
  },

  // Lister les documents originaux d'un AO
  getOriginalDocuments: async (id: string): Promise<string[]> => {
    if (CONFIG.USE_MOCK_DATA) return [];
    // Route API: GET /api/v1/appels-offres/{id}/original-documents
    const response = await client<{ data: Array<{name: string, size: number, url: string}>, error: any }>(`appels-offres/${id}/original-documents`);
    // Retourner uniquement les noms de fichiers
    return (response.data || []).map(doc => doc.name);
  },

  // Télécharger un document original
  downloadDocument: async (id: string, filename: string): Promise<Blob> => {
    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(
      `${CONFIG.API_BASE_URL}/appels-offres/${id}/original-documents/${encodeURIComponent(filename)}`,
      { headers }
    );

    if (!response.ok) {
      throw new ApiError('Erreur lors du téléchargement', response.status);
    }

    return response.blob();
  },

  // Upload de fichiers pour créer un nouvel AO
  uploadFiles: async (files: File[], publicationDate?: string, publicationHeure?: string): Promise<AOData> => {
    if (CONFIG.USE_MOCK_DATA) {
      return new Promise((resolve) => {
        const newAO = {
          id: `ao_${Date.now()}`,
          informations_generales: { numero_ao: 'MOCK-AO' }
        } as AOData;
        setTimeout(() => resolve(newAO), 1500);
      });
    }

    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    
    if (publicationDate) formData.append('publication_date', publicationDate);
    if (publicationHeure) formData.append('publication_heure', publicationHeure);

    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${CONFIG.API_BASE_URL}/appels-offres/upload`, {
      method: 'POST',
      body: formData,
      headers
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(
        errorData.detail || errorData.message || 'Erreur lors de l\'upload', 
        response.status
      );
    }

    const result = await response.json();
    return result.data;
  },

  // Upload de document(s) pour une enveloppe (supporte un ou plusieurs fichiers)
  uploadDocument: async (
    aoId: string, 
    files: File | File[], 
    enveloppe: string = 'env1', 
    sectionId: string = 'env1_admin', 
    documentIndex: number = 0
  ): Promise<{ id: string, name: string, url: string }[]> => {
    // Normaliser en tableau
    const fileArray = Array.isArray(files) ? files : [files];
    
    if (CONFIG.USE_MOCK_DATA) {
        return new Promise(resolve => setTimeout(() => 
          resolve(fileArray.map((f, i) => ({ id: `mock-id-${i}`, name: f.name, url: '#' }))), 
          1000
        ));
    }
    
    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    // Upload chaque fichier et collecter les résultats
    const results: { id: string, name: string, url: string }[] = [];
    
    for (const file of fileArray) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('enveloppe', enveloppe);
      formData.append('section_id', sectionId);
      formData.append('document_index', documentIndex.toString());

      const response = await fetch(`${CONFIG.API_BASE_URL}/documents/${aoId}/upload`, {
          method: 'POST',
          body: formData,
          headers,
      });

      if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new ApiError(errorData.detail || errorData.error?.message || `Erreur lors du téléversement de ${file.name}`, response.status);
      }

      const result = await response.json();
      results.push(result.data || result);
    }
    
    return results;
  },

  // Récupérer un fichier document sous forme de Blob (pour export ZIP)
  getDocumentFile: async (aoId: string, filename: string): Promise<Blob | null> => {
    if (CONFIG.USE_MOCK_DATA) return null;
    
    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/appels-offres/${aoId}/original-documents/${encodeURIComponent(filename)}`,
        { headers }
      );

      if (!response.ok) {
        console.warn(`Document non trouvé: ${filename}`);
        return null;
      }

      return response.blob();
    } catch (error) {
      console.error(`Erreur lors de la récupération du document ${filename}:`, error);
      return null;
    }
  },

  // Récupérer tous les documents uploadés d'un AO avec leurs infos
  getUploadedDocuments: async (id: string): Promise<Array<{name: string, size: number, url: string}>> => {
    if (CONFIG.USE_MOCK_DATA) return [];
    try {
      const response = await client<{ data: Array<{name: string, size: number, url: string}>, error: any }>(`appels-offres/${id}/original-documents`);
      return response.data || [];
    } catch {
      return [];
    }
  },

  // Supprimer un fichier uploadé
  deleteUploadedFile: async (aoId: string, fileId: string, sectionId: string, documentIndex: number): Promise<void> => {
    if (CONFIG.USE_MOCK_DATA) return;
    
    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${CONFIG.API_BASE_URL}/documents/${aoId}/file/${fileId}?section_id=${sectionId}&document_index=${documentIndex}`, {
      method: 'DELETE',
      headers
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(errorData.detail || 'Erreur lors de la suppression', response.status);
    }
  },

  // Supprimer un document requis d'une enveloppe
  deleteDocumentRequis: async (aoId: string, sectionId: string, index: number, lotIndex?: number): Promise<void> => {
    if (CONFIG.USE_MOCK_DATA) return;
    
    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Construire l'URL avec lot_index si fourni
    let url = `${CONFIG.API_BASE_URL}/documents/${aoId}/enveloppe/${sectionId}/${index}`;
    if (lotIndex !== undefined) {
      url += `?lot_index=${lotIndex}`;
    }

    const response = await fetch(url, {
      method: 'DELETE',
      headers
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(errorData.detail || 'Erreur lors de la suppression du document requis', response.status);
    }
  },

  // Télécharger/visualiser un fichier uploadé d'une enveloppe
  getEnvelopeFile: async (aoId: string, fileId: string): Promise<Blob | null> => {
    if (CONFIG.USE_MOCK_DATA) return null;
    
    const token = localStorage.getItem('auth_token');
    const headers: Record<string, string> = {};
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/documents/${aoId}/file/${fileId}`,
        { headers }
      );

      if (!response.ok) {
        console.warn(`Fichier non trouvé: ${fileId}`);
        return null;
      }

      return response.blob();
    } catch (error) {
      console.error(`Erreur lors de la récupération du fichier ${fileId}:`, error);
      return null;
    }
  }
};

// Service d'authentification (optionnel)
export const authService = {
  // Connexion
  login: async (email: string, password: string): Promise<{ access_token: string, user: any }> => {
    const response = await client<{ access_token: string, user: any }>('auth/login', {
      method: 'POST',
      body: { email, password }
    });
    
    // Stocker le token
    if (response.access_token) {
      localStorage.setItem('auth_token', response.access_token);
    }
    
    return response;
  },
  
  // Déconnexion
  logout: async (): Promise<void> => {
    try {
      await client<void>('auth/logout', { method: 'POST' });
    } finally {
      // Toujours supprimer le token, même en cas d'erreur
      localStorage.removeItem('auth_token');
    }
  },
  
  // Récupérer l'utilisateur actuel
  getCurrentUser: async (): Promise<any> => {
    return client<any>('auth/me');
  },
  
  // Vérifier si l'utilisateur est authentifié
  isAuthenticated: (): boolean => {
    return !!localStorage.getItem('auth_token');
  }
};