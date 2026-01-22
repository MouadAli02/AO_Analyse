# Intégration Frontend - Système de Permissions

## Vue d'ensemble

Ce guide explique comment intégrer le système de permissions par AO dans le frontend.

## Types TypeScript

```typescript
// Types pour les permissions
export enum EnvelopeType {
  ADMINISTRATIVE = "administrative",
  TECHNIQUE = "technique",
  FINANCIERE = "financiere"
}

export enum PermissionPreset {
  VIEWER = "viewer",
  EDITOR_ADMIN = "editor_admin",
  EDITOR_TECH = "editor_tech",
  EDITOR_FINANCE = "editor_finance",
  EDITOR_FULL = "editor_full",
  MANAGER = "manager"
}

export interface AOPermission {
  id: string;
  user_id: string;
  ao_id: string;
  can_view: boolean;
  can_edit_administrative: boolean;
  can_edit_technique: boolean;
  can_edit_financiere: boolean;
  can_view_documents: boolean;
  can_upload_documents: boolean;
  can_delete_documents: boolean;
  can_change_status: boolean;
  can_export: boolean;
  notes?: string;
  granted_by: string;
  granted_at: string;
  updated_at: string;
  revoked_at?: string;
  user_email?: string;
  user_name?: string;
  granted_by_email?: string;
  granted_by_name?: string;
}

export interface AOPermissionCreate {
  user_id: string;
  ao_id: string;
  can_view?: boolean;
  can_edit_administrative?: boolean;
  can_edit_technique?: boolean;
  can_edit_financiere?: boolean;
  can_view_documents?: boolean;
  can_upload_documents?: boolean;
  can_delete_documents?: boolean;
  can_change_status?: boolean;
  can_export?: boolean;
  notes?: string;
}

export interface AOPermissionPresetCreate {
  user_id: string;
  ao_id: string;
  preset: PermissionPreset;
  notes?: string;
}

export interface AOPermissionBulkCreate {
  ao_id: string;
  user_ids: string[];
  permissions: Omit<AOPermissionCreate, 'user_id' | 'ao_id'>;
}
```

## Services API

```typescript
// services/permissionService.ts

import axios from 'axios';
import { AOPermission, AOPermissionCreate, AOPermissionPresetCreate, AOPermissionBulkCreate } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const permissionService = {
  // Admin endpoints
  
  async createPermission(data: AOPermissionCreate): Promise<AOPermission> {
    const response = await axios.post(`${API_BASE_URL}/api/v1/admin/permissions`, data);
    return response.data;
  },

  async createPermissionWithPreset(data: AOPermissionPresetCreate): Promise<AOPermission> {
    const response = await axios.post(`${API_BASE_URL}/api/v1/admin/permissions/preset`, data);
    return response.data;
  },

  async bulkAssignUsers(data: AOPermissionBulkCreate): Promise<AOPermission[]> {
    const response = await axios.post(`${API_BASE_URL}/api/v1/admin/permissions/bulk`, data);
    return response.data;
  },

  async getAOPermissions(aoId: string, includeRevoked = false): Promise<{ 
    ao_id: string;
    ao_number?: string;
    total_users: number;
    permissions: AOPermission[];
  }> {
    const response = await axios.get(
      `${API_BASE_URL}/api/v1/admin/permissions/ao/${aoId}`,
      { params: { include_revoked: includeRevoked } }
    );
    return response.data;
  },

  async updatePermission(permissionId: string, data: Partial<AOPermissionCreate>): Promise<AOPermission> {
    const response = await axios.patch(`${API_BASE_URL}/api/v1/admin/permissions/${permissionId}`, data);
    return response.data;
  },

  async revokePermission(permissionId: string): Promise<AOPermission> {
    const response = await axios.delete(`${API_BASE_URL}/api/v1/admin/permissions/${permissionId}`);
    return response.data;
  },

  // User endpoints
  
  async getMyPermissions(includeRevoked = false): Promise<AOPermission[]> {
    const response = await axios.get(
      `${API_BASE_URL}/api/v1/my/permissions`,
      { params: { include_revoked: includeRevoked } }
    );
    return response.data;
  },

  async getMyAOs(): Promise<any[]> {
    const response = await axios.get(`${API_BASE_URL}/api/v1/my/aos`);
    return response.data;
  },

  async getMyPermissionForAO(aoId: string): Promise<AOPermission | null> {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/v1/my/aos/${aoId}/permission`);
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        return null;
      }
      throw error;
    }
  }
};
```

## Composants React

### Hook pour les permissions

```typescript
// hooks/usePermissions.ts

import { useQuery } from '@tanstack/react-query';
import { permissionService } from '../services/permissionService';
import { useAuth } from './useAuth';

export function useMyPermissions() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['my-permissions', user?.id],
    queryFn: () => permissionService.getMyPermissions(),
    enabled: !!user && user.role !== 'admin'
  });
}

export function useMyAOs() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['my-aos', user?.id],
    queryFn: () => permissionService.getMyAOs(),
    enabled: !!user
  });
}

export function useAOPermission(aoId: string) {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['ao-permission', aoId, user?.id],
    queryFn: () => permissionService.getMyPermissionForAO(aoId),
    enabled: !!user && !!aoId
  });
}

export function useAOPermissions(aoId: string) {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['ao-permissions', aoId],
    queryFn: () => permissionService.getAOPermissions(aoId),
    enabled: !!user && user.role === 'admin' && !!aoId
  });
}
```

### Composant pour afficher les permissions

```typescript
// components/PermissionBadge.tsx

import { AOPermission } from '../types';

interface PermissionBadgeProps {
  permission: AOPermission;
}

export function PermissionBadge({ permission }: PermissionBadgeProps) {
  const getPermissionLevel = () => {
    if (permission.can_delete_documents && permission.can_change_status) {
      return { label: 'Manager', color: 'bg-purple-100 text-purple-800' };
    }
    if (permission.can_edit_administrative && permission.can_edit_technique && permission.can_edit_financiere) {
      return { label: 'Éditeur complet', color: 'bg-blue-100 text-blue-800' };
    }
    if (permission.can_edit_administrative) {
      return { label: 'Éditeur admin', color: 'bg-green-100 text-green-800' };
    }
    if (permission.can_edit_technique) {
      return { label: 'Éditeur technique', color: 'bg-yellow-100 text-yellow-800' };
    }
    if (permission.can_edit_financiere) {
      return { label: 'Éditeur financier', color: 'bg-orange-100 text-orange-800' };
    }
    return { label: 'Lecteur', color: 'bg-gray-100 text-gray-800' };
  };

  const { label, color } = getPermissionLevel();

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}
```

### Composant pour gérer les permissions (Admin)

```typescript
// components/AssignUserModal.tsx

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { permissionService } from '../services/permissionService';
import { PermissionPreset } from '../types';

interface AssignUserModalProps {
  aoId: string;
  users: Array<{ id: string; email: string; name: string }>;
  onClose: () => void;
}

export function AssignUserModal({ aoId, users, onClose }: AssignUserModalProps) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [preset, setPreset] = useState<PermissionPreset>(PermissionPreset.VIEWER);
  const [notes, setNotes] = useState('');
  
  const queryClient = useQueryClient();

  const assignMutation = useMutation({
    mutationFn: (data: any) => permissionService.createPermissionWithPreset(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ao-permissions', aoId] });
      onClose();
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    assignMutation.mutate({
      user_id: selectedUserId,
      ao_id: aoId,
      preset,
      notes
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-white rounded-lg p-6 max-w-md w-full">
        <h2 className="text-xl font-bold mb-4">Affecter un utilisateur</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Utilisateur</label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full border rounded-md p-2"
              required
            >
              <option value="">Sélectionner un utilisateur</option>
              {users.map(user => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Niveau de permission</label>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as PermissionPreset)}
              className="w-full border rounded-md p-2"
            >
              <option value={PermissionPreset.VIEWER}>Lecteur</option>
              <option value={PermissionPreset.EDITOR_ADMIN}>Éditeur administratif</option>
              <option value={PermissionPreset.EDITOR_TECH}>Éditeur technique</option>
              <option value={PermissionPreset.EDITOR_FINANCE}>Éditeur financier</option>
              <option value={PermissionPreset.EDITOR_FULL}>Éditeur complet</option>
              <option value={PermissionPreset.MANAGER}>Manager</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Notes (optionnel)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border rounded-md p-2"
              rows={3}
              maxLength={500}
              placeholder="Raison de l'affectation..."
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={assignMutation.isPending}
              className="flex-1 bg-blue-600 text-white rounded-md py-2 hover:bg-blue-700 disabled:opacity-50"
            >
              {assignMutation.isPending ? 'Attribution...' : 'Affecter'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-200 rounded-md py-2 hover:bg-gray-300"
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

### Composant pour protéger les routes

```typescript
// components/ProtectedAORoute.tsx

import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAOPermission } from '../hooks/usePermissions';
import { useAuth } from '../hooks/useAuth';

interface ProtectedAORouteProps {
  aoId: string;
  children: ReactNode;
  requiredPermission?: keyof AOPermission;
}

export function ProtectedAORoute({ aoId, children, requiredPermission }: ProtectedAORouteProps) {
  const { user } = useAuth();
  const { data: permission, isLoading } = useAOPermission(aoId);

  if (isLoading) {
    return <div>Chargement...</div>;
  }

  // Les admins ont tous les droits
  if (user?.role === 'admin') {
    return <>{children}</>;
  }

  // Vérifier si l'utilisateur a la permission
  if (!permission || !permission.can_view) {
    return <Navigate to="/403" replace />;
  }

  // Vérifier une permission spécifique si demandée
  if (requiredPermission && !permission[requiredPermission]) {
    return <Navigate to="/403" replace />;
  }

  return <>{children}</>;
}

// Usage:
// <ProtectedAORoute aoId={aoId} requiredPermission="can_edit_administrative">
//   <EditAdministrativeForm />
// </ProtectedAORoute>
```

## Intégration dans AODetail

```typescript
// components/AODetail.tsx

import { useAOPermission } from '../hooks/usePermissions';
import { useAuth } from '../hooks/useAuth';

export function AODetail({ aoId }: { aoId: string }) {
  const { user } = useAuth();
  const { data: permission } = useAOPermission(aoId);

  const canEditAdministrative = user?.role === 'admin' || permission?.can_edit_administrative;
  const canEditTechnique = user?.role === 'admin' || permission?.can_edit_technique;
  const canEditFinanciere = user?.role === 'admin' || permission?.can_edit_financiere;

  return (
    <div>
      <h1>Détails de l'AO</h1>
      
      {/* Afficher le badge de permission */}
      {permission && <PermissionBadge permission={permission} />}
      
      {/* Enveloppe Administrative */}
      {canEditAdministrative ? (
        <EditableEnvelope type="administrative" aoId={aoId} />
      ) : (
        <ReadOnlyEnvelope type="administrative" aoId={aoId} />
      )}
      
      {/* Enveloppe Technique */}
      {canEditTechnique ? (
        <EditableEnvelope type="technique" aoId={aoId} />
      ) : (
        <ReadOnlyEnvelope type="technique" aoId={aoId} />
      )}
      
      {/* Enveloppe Financière */}
      {canEditFinanciere ? (
        <EditableEnvelope type="financiere" aoId={aoId} />
      ) : (
        <ReadOnlyEnvelope type="financiere" aoId={aoId} />
      )}
    </div>
  );
}
```

## Points d'attention

1. **Caching** : Utiliser React Query pour cacher les permissions et éviter les requêtes répétitives
2. **Invalidation** : Invalider le cache quand les permissions changent
3. **Optimistic updates** : Mettre à jour l'UI immédiatement lors des changements de permissions
4. **Gestion d'erreurs** : Gérer les erreurs 403 de manière gracieuse
5. **Loading states** : Afficher des skeletons pendant le chargement des permissions

## Migration des composants existants

Pour migrer vos composants existants :

1. Remplacer les vérifications de rôle global par des vérifications de permissions par AO
2. Utiliser `useAOPermission` au lieu de vérifier uniquement `user.role`
3. Ajouter des états de chargement pour les permissions
4. Afficher des messages clairs quand un utilisateur n'a pas la permission requise
