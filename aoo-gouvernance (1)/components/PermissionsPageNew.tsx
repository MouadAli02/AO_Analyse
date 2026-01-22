import React, { useState, useEffect } from 'react';
import { CONFIG } from '../config';
import { 
  Shield, 
  Users, 
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  Eye,
  AlertCircle,
  CheckCircle,
  X,
  Save,
  User
} from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  is_active: boolean;
  is_approved: boolean;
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
  can_edit: boolean;
  notes?: string;
  granted_at: string;
  updated_at: string;
  revoked_at?: string;
}

interface UserWithPermissions extends User {
  permissions: (AOPermission & { ao_number?: string; ao_objet?: string })[];
}

interface PermissionsPageProps {
  onBack: () => void;
}

type PermissionPreset = 'viewer' | 'editor';

const PRESET_LABELS: Record<PermissionPreset, string> = {
  viewer: 'Lecteur',
  editor: 'Éditeur'
};

const PRESET_PERMISSIONS: Record<PermissionPreset, Partial<AOPermission>> = {
  viewer: {
    can_view: true,
    can_edit: false
  },
  editor: {
    can_view: true,
    can_edit: true
  }
};

export function PermissionsPageNew({ onBack }: PermissionsPageProps) {
  const [users, setUsers] = useState<UserWithPermissions[]>([]);
  const [aos, setAOs] = useState<AO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserWithPermissions | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('auth_token');
      
      // Charger les utilisateurs
      const usersResponse = await fetch(`${CONFIG.API_BASE_URL}/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!usersResponse.ok) throw new Error('Erreur lors du chargement des utilisateurs');
      const usersData = await usersResponse.json();
      const regularUsers = usersData.filter((u: User) => u.role === 'user');
      
      // Charger les AO
      const aosResponse = await fetch(`${CONFIG.API_BASE_URL}/appels-offres`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!aosResponse.ok) throw new Error('Erreur lors du chargement des AO');
      const aosData = await aosResponse.json();
      const aosList = Array.isArray(aosData) ? aosData : (aosData.data || []);
      setAOs(aosList);
      
      // Pour chaque utilisateur, charger ses permissions
      const usersWithPermissions = await Promise.all(
        regularUsers.map(async (user: User) => {
          try {
            const permResponse = await fetch(`${CONFIG.API_BASE_URL}/admin/permissions/user/${user.id}`, {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (permResponse.ok) {
              const permData = await permResponse.json();
              const permissions = (permData.permissions || []).map((perm: AOPermission) => {
                const ao = aosList.find((a: AO) => a.id === perm.ao_id);
                return {
                  ...perm,
                  ao_number: ao?.informations_generales?.numero_ao || ao?.ao_number,
                  ao_objet: ao?.informations_generales?.objet
                };
              });
              return { ...user, permissions };
            }
          } catch (err) {
            console.error(`Erreur chargement permissions pour ${user.email}:`, err);
          }
          return { ...user, permissions: [] };
        })
      );
      
      setUsers(usersWithPermissions);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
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
      
      // Recharger les données
      loadData();
      
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors de la révocation');
    }
  };

  const getPermissionBadge = (permission: AOPermission) => {
    if (permission.can_edit) {
      return { label: 'Éditeur', color: 'bg-blue-100 text-blue-800' };
    }
    return { label: 'Lecteur', color: 'bg-gray-100 text-gray-800' };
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
                <p className="text-gray-600 mt-1">Gérez les accès par utilisateur</p>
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

        {/* Liste des utilisateurs */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {users.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600">Aucun utilisateur trouvé</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {users.map(user => (
                <div key={user.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                          <User className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900 text-lg">{user.name}</h3>
                          <p className="text-sm text-gray-600">{user.email}</p>
                          {!user.is_active && (
                            <span className="inline-block mt-1 px-2 py-0.5 bg-red-100 text-red-800 text-xs rounded-full">
                              Inactif
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {/* Permissions de l'utilisateur */}
                      {user.permissions.length === 0 ? (
                        <div className="ml-15 mt-3 text-sm text-gray-500 italic">
                          Aucun AO affecté
                        </div>
                      ) : (
                        <div className="ml-15 space-y-2">
                          <p className="text-sm font-medium text-gray-700">
                            {user.permissions.length} AO affecté{user.permissions.length > 1 ? 's' : ''}
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {user.permissions.map(perm => {
                              const badge = getPermissionBadge(perm);
                              return (
                                <div key={perm.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3 border border-gray-200">
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-gray-900 truncate">
                                      {perm.ao_number || `AO ${perm.ao_id.substring(0, 8)}`}
                                    </p>
                                    <p className="text-xs text-gray-600 truncate">
                                      {perm.ao_objet}
                                    </p>
                                    <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs ${badge.color}`}>
                                      {badge.label}
                                    </span>
                                  </div>
                                  <div className="flex items-center space-x-1 ml-2">
                                    <button
                                      onClick={() => {
                                        setSelectedUser(user);
                                        setShowAssignModal(true);
                                      }}
                                      className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                                      title="Modifier"
                                    >
                                      <Edit2 className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => revokePermission(perm.id)}
                                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                                      title="Révoquer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <button
                      onClick={() => {
                        setSelectedUser(user);
                        setShowAssignModal(true);
                      }}
                      className="ml-4 flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Affecter AO</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal d'affectation/modification */}
        {showAssignModal && selectedUser && (
          <AssignAOModal
            user={selectedUser}
            aos={aos}
            onClose={() => {
              setShowAssignModal(false);
              setSelectedUser(null);
            }}
            onSuccess={() => {
              setShowAssignModal(false);
              setSelectedUser(null);
              loadData();
            }}
          />
        )}
      </div>
    </div>
  );
}

// Modal d'affectation d'AO à un utilisateur
function AssignAOModal({ 
  user,
  aos,
  onClose, 
  onSuccess 
}: { 
  user: UserWithPermissions;
  aos: AO[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [selectedAOs, setSelectedAOs] = useState<string[]>([]);
  const [preset, setPreset] = useState<PermissionPreset>('viewer');
  const [customPermissions, setCustomPermissions] = useState<Partial<AOPermission>>(PRESET_PERMISSIONS.viewer);
  const [useCustom, setUseCustom] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtrer les AO non encore affectés
  const availableAOs = aos.filter(ao => 
    !user.permissions.find(p => p.ao_id === ao.id)
  );

  const handlePresetChange = (newPreset: PermissionPreset) => {
    setPreset(newPreset);
    setCustomPermissions(PRESET_PERMISSIONS[newPreset]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (selectedAOs.length === 0) {
      setError('Veuillez sélectionner au moins un AO');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('auth_token');
      
      // Créer une permission pour chaque AO sélectionné
      for (const aoId of selectedAOs) {
        const body = useCustom ? {
          user_id: user.id,
          ao_id: aoId,
          notes: notes || undefined,
          ...customPermissions
        } : {
          user_id: user.id,
          ao_id: aoId,
          preset: preset,
          notes: notes || undefined
        };

        const endpoint = useCustom 
          ? `${CONFIG.API_BASE_URL}/admin/permissions`
          : `${CONFIG.API_BASE_URL}/admin/permissions/preset`;

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });
        
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.detail || 'Erreur lors de l\'affectation');
        }
      }
      
      onSuccess();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  const toggleAO = (aoId: string) => {
    setSelectedAOs(prev => 
      prev.includes(aoId) 
        ? prev.filter(id => id !== aoId)
        : [...prev, aoId]
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Affecter des AO à {user.name}
              </h2>
              <p className="text-sm text-gray-600 mt-1">{user.email}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Sélection des AO */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sélectionner les AO ({selectedAOs.length} sélectionné{selectedAOs.length > 1 ? 's' : ''})
              </label>
              
              {availableAOs.length === 0 ? (
                <p className="text-sm text-gray-500 italic">
                  Tous les AO ont déjà été affectés à cet utilisateur
                </p>
              ) : (
                <div className="border border-gray-300 rounded-lg max-h-60 overflow-y-auto">
                  {availableAOs.map(ao => (
                    <label
                      key={ao.id}
                      className="flex items-start p-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                    >
                      <input
                        type="checkbox"
                        checked={selectedAOs.includes(ao.id)}
                        onChange={() => toggleAO(ao.id)}
                        className="mt-1 mr-3 flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">
                          {ao.informations_generales?.numero_ao || ao.ao_number || `AO ${ao.id.substring(0, 8)}`}
                        </p>
                        <p className="text-xs text-gray-600 truncate">
                          {ao.informations_generales?.objet || 'Sans objet'}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Type de permissions */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Type de permissions
              </label>
              <div className="flex items-center space-x-4 mb-3">
                <label className="flex items-center">
                  <input
                    type="radio"
                    checked={!useCustom}
                    onChange={() => setUseCustom(false)}
                    className="mr-2"
                  />
                  <span className="text-sm">Preset</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    checked={useCustom}
                    onChange={() => setUseCustom(true)}
                    className="mr-2"
                  />
                  <span className="text-sm">Personnalisé</span>
                </label>
              </div>

              {!useCustom ? (
                <select
                  value={preset}
                  onChange={(e) => handlePresetChange(e.target.value as PermissionPreset)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {Object.entries(PRESET_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="space-y-2 border border-gray-300 rounded-lg p-4">
                  {[
                    { key: 'can_view', label: 'Voir l\'AO (lecture)' },
                    { key: 'can_edit', label: 'Modifier l\'AO (toutes enveloppes, documents, statut)' },
                  ].map(({ key, label }) => (
                    <label key={key} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={customPermissions[key as keyof AOPermission] as boolean || false}
                        onChange={(e) => setCustomPermissions(prev => ({
                          ...prev,
                          [key]: e.target.checked
                        }))}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-700">{label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes (optionnel)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={2}
                maxLength={500}
                placeholder="Raison de l'affectation..."
              />
            </div>
          </form>
        </div>

        <div className="p-6 border-t border-gray-200 bg-gray-50">
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={loading || selectedAOs.length === 0}
              className="flex-1 flex items-center justify-center space-x-2 bg-blue-600 text-white rounded-lg py-3 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              <Save className="w-5 h-5" />
              <span>{loading ? 'Attribution...' : `Affecter ${selectedAOs.length} AO${selectedAOs.length > 1 ? 's' : ''}`}</span>
            </button>
            <button
              onClick={onClose}
              disabled={loading}
              className="px-6 bg-gray-200 text-gray-700 rounded-lg py-3 hover:bg-gray-300 disabled:opacity-50 font-medium"
            >
              Annuler
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
