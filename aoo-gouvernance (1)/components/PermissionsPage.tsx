import React, { useState, useEffect } from 'react';
import { CONFIG } from '../config';
import { 
  Shield, 
  Users, 
  FileText,
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  Eye,
  AlertCircle,
  CheckCircle,
  Clock
} from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface AO {
  id: string;
  ao_number?: string;
  business_status: string;
  informations_generales?: {
    objet?: string;
    numero_ao?: string;
  };
}

interface AOPermission {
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
  granted_at: string;
  updated_at: string;
  revoked_at?: string;
  user_email?: string;
  user_name?: string;
  granted_by_email?: string;
  granted_by_name?: string;
}

interface PermissionsPageProps {
  onBack: () => void;
}

type PermissionPreset = 'viewer' | 'editor_admin' | 'editor_tech' | 'editor_finance' | 'editor_full' | 'manager';

const PRESET_LABELS: Record<PermissionPreset, string> = {
  viewer: 'Lecteur',
  editor_admin: 'Éditeur Administratif',
  editor_tech: 'Éditeur Technique',
  editor_finance: 'Éditeur Financier',
  editor_full: 'Éditeur Complet',
  manager: 'Manager'
};

const PRESET_DESCRIPTIONS: Record<PermissionPreset, string> = {
  viewer: 'Lecture seule + export',
  editor_admin: '+ Modifier enveloppe administrative',
  editor_tech: '+ Modifier enveloppe technique',
  editor_finance: '+ Modifier enveloppe financière',
  editor_full: '+ Modifier toutes les enveloppes',
  manager: '+ Droits complets (supprimer documents)'
};

export function PermissionsPage({ onBack }: PermissionsPageProps) {
  const [selectedAO, setSelectedAO] = useState<string | null>(null);
  const [aos, setAOs] = useState<AO[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [permissions, setPermissions] = useState<AOPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedAO) {
      loadPermissions(selectedAO);
    }
  }, [selectedAO]);

  const loadInitialData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('auth_token');
      
      // Charger les AO
      const aosResponse = await fetch(`${CONFIG.API_BASE_URL}/appels-offres`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!aosResponse.ok) throw new Error('Erreur lors du chargement des AO');
      const aosData = await aosResponse.json();
      // L'API peut retourner un objet avec une propriété data ou directement un tableau
      const aosList = Array.isArray(aosData) ? aosData : (aosData.data || []);
      setAOs(aosList);
      
      // Charger les utilisateurs
      const usersResponse = await fetch(`${CONFIG.API_BASE_URL}/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!usersResponse.ok) throw new Error('Erreur lors du chargement des utilisateurs');
      const usersData = await usersResponse.json();
      setUsers(usersData.filter((u: User) => u.role === 'user'));
      
      // Sélectionner le premier AO par défaut
      if (aosList.length > 0) {
        setSelectedAO(aosList[0].id);
      }
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  const loadPermissions = async (aoId: string) => {
    try {
      const token = localStorage.getItem('auth_token');
      
      const response = await fetch(`${CONFIG.API_BASE_URL}/admin/permissions/ao/${aoId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) throw new Error('Erreur lors du chargement des permissions');
      const data = await response.json();
      setPermissions(data.permissions || []);
      
    } catch (err) {
      console.error('Erreur:', err);
      setPermissions([]);
    }
  };

  const getPermissionBadge = (permission: AOPermission) => {
    if (permission.can_delete_documents && permission.can_change_status) {
      return { label: 'Manager', color: 'bg-purple-100 text-purple-800' };
    }
    if (permission.can_edit_administrative && permission.can_edit_technique && permission.can_edit_financiere) {
      return { label: 'Éditeur Complet', color: 'bg-blue-100 text-blue-800' };
    }
    if (permission.can_edit_administrative) {
      return { label: 'Éditeur Admin', color: 'bg-green-100 text-green-800' };
    }
    if (permission.can_edit_technique) {
      return { label: 'Éditeur Tech', color: 'bg-yellow-100 text-yellow-800' };
    }
    if (permission.can_edit_financiere) {
      return { label: 'Éditeur Finance', color: 'bg-orange-100 text-orange-800' };
    }
    return { label: 'Lecteur', color: 'bg-gray-100 text-gray-800' };
  };

  const revokePermission = async (permissionId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir révoquer cette permission ?')) return;
    
    try {
      const token = localStorage.getItem('auth_token');
      
      const response = await fetch(`${CONFIG.API_BASE_URL}/admin/permissions/${permissionId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) throw new Error('Erreur lors de la révocation');
      
      // Recharger les permissions
      if (selectedAO) {
        loadPermissions(selectedAO);
      }
      
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors de la révocation');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Chargement...</p>
        </div>
      </div>
    );
  }

  const selectedAOData = aos.find(ao => ao.id === selectedAO);

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Retour
          </button>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Shield className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Gestion des Permissions</h1>
                <p className="text-gray-600 mt-1">Contrôlez l'accès aux AO par utilisateur</p>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start">
            <AlertCircle className="w-5 h-5 text-red-500 mr-3 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-medium text-red-800">Erreur</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Sélection de l'AO */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Sélectionner un AO
          </label>
          <select
            value={selectedAO || ''}
            onChange={(e) => setSelectedAO(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {aos.map(ao => (
              <option key={ao.id} value={ao.id}>
                {ao.informations_generales?.numero_ao || ao.ao_number || `AO ${ao.id.substring(0, 8)}`} - {ao.informations_generales?.objet || 'Sans objet'}
              </option>
            ))}
          </select>
        </div>

        {selectedAO && (
          <>
            {/* Actions */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    Permissions pour {selectedAOData?.ao_number || `AO ${selectedAO?.substring(0, 8)}`}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {permissions.length} utilisateur(s) affecté(s)
                  </p>
                </div>
                
                <button
                  onClick={() => setShowAssignModal(true)}
                  className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  <Plus className="w-5 h-5" />
                  <span>Affecter un utilisateur</span>
                </button>
              </div>
            </div>

            {/* Liste des permissions */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              {permissions.length === 0 ? (
                <div className="p-8 text-center">
                  <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600">Aucun utilisateur affecté à cet AO</p>
                  <button
                    onClick={() => setShowAssignModal(true)}
                    className="mt-4 text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Affecter le premier utilisateur
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {permissions.map(permission => {
                    const badge = getPermissionBadge(permission);
                    
                    return (
                      <div key={permission.id} className="p-6 hover:bg-gray-50">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                <Users className="w-5 h-5 text-blue-600" />
                              </div>
                              <div>
                                <h3 className="font-medium text-gray-900">{permission.user_name}</h3>
                                <p className="text-sm text-gray-600">{permission.user_email}</p>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-xs font-medium ${badge.color}`}>
                                {badge.label}
                              </span>
                            </div>
                            
                            <div className="ml-13 grid grid-cols-2 md:grid-cols-4 gap-2 mt-3">
                              {permission.can_view && (
                                <div className="flex items-center text-xs text-gray-600">
                                  <Eye className="w-3 h-3 mr-1 text-green-500" />
                                  <span>Voir</span>
                                </div>
                              )}
                              {permission.can_edit_administrative && (
                                <div className="flex items-center text-xs text-gray-600">
                                  <Edit2 className="w-3 h-3 mr-1 text-blue-500" />
                                  <span>Admin</span>
                                </div>
                              )}
                              {permission.can_edit_technique && (
                                <div className="flex items-center text-xs text-gray-600">
                                  <Edit2 className="w-3 h-3 mr-1 text-yellow-500" />
                                  <span>Tech</span>
                                </div>
                              )}
                              {permission.can_edit_financiere && (
                                <div className="flex items-center text-xs text-gray-600">
                                  <Edit2 className="w-3 h-3 mr-1 text-orange-500" />
                                  <span>Finance</span>
                                </div>
                              )}
                            </div>
                            
                            {permission.notes && (
                              <p className="ml-13 mt-2 text-sm text-gray-500 italic">{permission.notes}</p>
                            )}
                            
                            <p className="ml-13 mt-2 text-xs text-gray-400">
                              Accordé le {new Date(permission.granted_at).toLocaleDateString('fr-FR')}
                              {permission.granted_by_name && ` par ${permission.granted_by_name}`}
                            </p>
                          </div>
                          
                          <button
                            onClick={() => revokePermission(permission.id)}
                            className="ml-4 p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            title="Révoquer l'accès"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* Modal d'affectation */}
        {showAssignModal && selectedAO && (
          <AssignUserModal
            aoId={selectedAO}
            aoNumber={selectedAOData?.ao_number || ''}
            users={users.filter(u => !permissions.find(p => p.user_id === u.id))}
            onClose={() => setShowAssignModal(false)}
            onSuccess={() => {
              setShowAssignModal(false);
              loadPermissions(selectedAO);
            }}
          />
        )}
      </div>
    </div>
  );
}

// Modal d'affectation d'utilisateur
function AssignUserModal({ 
  aoId, 
  aoNumber,
  users, 
  onClose, 
  onSuccess 
}: { 
  aoId: string;
  aoNumber: string;
  users: User[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [preset, setPreset] = useState<PermissionPreset>('viewer');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedUserId) {
      setError('Veuillez sélectionner un utilisateur');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('auth_token');
      
      const response = await fetch(`${CONFIG.API_BASE_URL}/admin/permissions/preset`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          user_id: selectedUserId,
          ao_id: aoId,
          preset: preset,
          notes: notes || undefined
        })
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Erreur lors de l\'affectation');
      }
      
      onSuccess();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">
          Affecter un utilisateur à {aoNumber}
        </h2>
        
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start">
            <AlertCircle className="w-5 h-5 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Utilisateur
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Niveau de permission
            </label>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as PermissionPreset)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {Object.entries(PRESET_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              {PRESET_DESCRIPTIONS[preset]}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes (optionnel)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              maxLength={500}
              placeholder="Raison de l'affectation..."
            />
          </div>

          <div className="flex gap-2 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-blue-600 text-white rounded-md py-2 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Attribution...' : 'Affecter'}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 bg-gray-200 text-gray-700 rounded-md py-2 hover:bg-gray-300 disabled:opacity-50"
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
