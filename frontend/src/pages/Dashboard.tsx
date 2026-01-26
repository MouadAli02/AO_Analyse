import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Calendar, 
  FileText, 
  Eye, 
  Trash2, 
  LayoutGrid, 
  Kanban as KanbanIcon, 
  TrendingUp, 
  Clock, 
  Award, 
  Search,
  Filter,
  ArrowUpDown,
  ChevronRight,
  Target,
  Building2,
  RefreshCw
} from 'lucide-react';
import { api, AppelOffre } from '../api/client';
import { ImportButton } from '../components/features/tenders/ImportButton';

export function Dashboard() {
  const navigate = useNavigate();
  const [appelOffres, setAppelOffres] = useState<AppelOffre[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    fetchAppelOffres();
  }, []);

  const fetchAppelOffres = async () => {
    setLoading(true);
    try {
      const { data, error } = await api.appelsOffres.getAll();

      if (error) throw error;
      setAppelOffres(data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des AO:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet appel d\'offres ?')) return;

    try {
      const { error } = await api.appelsOffres.delete(id);

      if (error) throw error;
      setAppelOffres(appelOffres.filter(ao => ao.id !== id));
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
    }
  };

  // Filtered and sorted data
  const filteredAO = appelOffres
    .filter(ao => {
      const matchesSearch = searchQuery === '' || 
        ao.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ao.numero_ao?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ao.client?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || ao.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const dateA = new Date(a.created_at || a.createdAt || 0).getTime();
      const dateB = new Date(b.created_at || b.createdAt || 0).getTime();
      return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

  // Stats calculations
  const stats = {
    total: appelOffres.length,
    enPreparation: appelOffres.filter(ao => ao.status === 'en_preparation').length,
    soumis: appelOffres.filter(ao => ao.status === 'soumis').length,
    gagne: appelOffres.filter(ao => ao.status === 'gagne').length,
    'Non Attribué': appelOffres.filter(ao => ao.status === 'Non Attribué').length,
    enEvaluation: appelOffres.filter(ao => ao.status === 'en_evaluation').length,
  };

  const successRate = stats.total > 0 
    ? Math.round((stats.gagne / (stats.gagne + stats['Non Attribué'] || 1)) * 100) 
    : 0;

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { bg: string; text: string; dot: string; label: string }> = {
      Nouveau: { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-400', label: 'Nouveau' },
      en_preparation: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', label: 'En préparation' },
      soumis: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Soumis' },
      en_evaluation: { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500', label: 'En évaluation' },
      gagne: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Approuvé' },
      'Non Attribué': { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500', label: 'Non Attribué' },
    };

    const config = statusConfig[status] || statusConfig.Nouveau;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`}></span>
        {config.label}
      </span>
    );
  };

  const getDaysUntilDeadline = (dateStr: string | null) => {
    if (!dateStr) return null;
    try {
      const deadline = new Date(dateStr.split('/').reverse().join('-'));
      const today = new Date();
      const diffTime = deadline.getTime() - today.getTime();
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch {
      return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center animate-fadeIn">
          <div className="w-10 h-10 border-2 border-gray-200 border-t-blue-600 rounded-full animate-spin mx-auto"></div>
          <p className="text-gray-500 mt-3 text-sm">Chargement...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Tableau de Bord</h1>
              <p className="text-gray-500 text-sm mt-0.5">Gestion des appels d'offres</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchAppelOffres}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Actualiser"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <ImportButton onImportSuccess={fetchAppelOffres} />
              <button
                onClick={() => navigate('/kanban')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors text-sm"
              >
                <KanbanIcon className="h-4 w-4" />
                Kanban
              </button>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
          {/* Total */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <LayoutGrid className="h-4 w-4 text-blue-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            <p className="text-xs text-gray-500 mt-0.5">Total AO</p>
          </div>

          {/* En préparation */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-amber-50 rounded-lg">
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.enPreparation}</p>
            <p className="text-xs text-gray-500 mt-0.5">En préparation</p>
          </div>

          {/* Soumis */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-purple-50 rounded-lg">
                <TrendingUp className="h-4 w-4 text-purple-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.soumis + stats.enEvaluation}</p>
            <p className="text-xs text-gray-500 mt-0.5">En cours</p>
          </div>

          {/* Approuvés */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-emerald-50 rounded-lg">
                <Award className="h-4 w-4 text-emerald-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-emerald-600">{stats.gagne}</p>
            <p className="text-xs text-gray-500 mt-0.5">Approuvés</p>
          </div>

          {/* Taux de succès */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-indigo-50 rounded-lg">
                <Target className="h-4 w-4 text-indigo-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-indigo-600">{successRate}%</p>
            <p className="text-xs text-gray-500 mt-0.5">Taux de succès</p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-xl border border-gray-200 mb-4">
          <div className="p-4 flex flex-col sm:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher par titre, numéro ou client..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Tous les statuts</option>
                <option value="Nouveau">Nouveau</option>
                <option value="en_preparation">En préparation</option>
                <option value="soumis">Soumis</option>
                <option value="en_evaluation">En évaluation</option>
                <option value="gagne">Approuvé</option>
                <option value="perdu">Perdu</option>
                              <option value="Non Attribué">Non Attribué</option>
              </select>
            </div>

            {/* Sort */}
            <button
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <ArrowUpDown className="h-4 w-4" />
              {sortOrder === 'desc' ? 'Plus récent' : 'Plus ancien'}
            </button>
          </div>
        </div>

        {/* Results info */}
        {searchQuery || statusFilter !== 'all' ? (
          <div className="mb-4 text-sm text-gray-500">
            {filteredAO.length} résultat(s) trouvé(s)
            {searchQuery && <span> pour "{searchQuery}"</span>}
          </div>
        ) : null}

        {/* Table / Cards */}
        {filteredAO.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <div className="w-14 h-14 bg-gray-100 rounded-xl flex items-center justify-center mx-auto mb-4">
              <FileText className="h-7 w-7 text-gray-400" />
            </div>
            {appelOffres.length === 0 ? (
              <>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Aucun appel d'offres</h3>
                <p className="text-gray-500 mb-6 text-sm max-w-md mx-auto">
                  Importez un fichier JSON pour créer votre premier appel d'offres.
                </p>
                <ImportButton onImportSuccess={fetchAppelOffres} />
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Aucun résultat</h3>
                <p className="text-gray-500 text-sm">
                  Essayez de modifier vos critères de recherche.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Appel d'Offres</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">CLIENT</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Échéance</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Statut</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredAO.map((ao) => {
                    const daysLeft = getDaysUntilDeadline(ao.date_limite_depot || ao.dateLimiteDepot || null);
                    return (
                      <tr key={ao.id} className="hover:bg-gray-50 transition-colors group">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center text-white font-semibold text-sm shadow-sm">
                              {ao.title?.charAt(0) || 'A'}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-gray-900 truncate max-w-[250px]">{ao.title}</div>
                              {ao.numero_ao && (
                                <div className="text-xs text-gray-500">N° {ao.numero_ao}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-sm text-gray-700">
                            <Building2 className="h-3.5 w-3.5 text-gray-400" />
                            <span className="truncate max-w-[180px]">{ao.client || '-'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-gray-400" />
                            <span className="text-sm text-gray-700">{ao.date_limite_depot || '-'}</span>
                            {daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && (
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                                daysLeft <= 3 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                              }`}>
                                {daysLeft === 0 ? 'Aujourd\'hui' : `${daysLeft}j`}
                              </span>
                            )}
                            {daysLeft !== null && daysLeft < 0 && (
                              <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-gray-100 text-gray-500">
                                Expiré
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {getStatusBadge(ao.status)}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => navigate(`/ao/${encodeURIComponent(ao.numero_ao || ao.id)}`)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Voir les détails"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(ao.id)}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden divide-y divide-gray-100">
              {filteredAO.map((ao) => {
                const daysLeft = getDaysUntilDeadline(ao.date_limite_depot || ao.dateLimiteDepot || null);
                return (
                  <div 
                    key={ao.id} 
                    className="p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => navigate(`/ao/${encodeURIComponent(ao.numero_ao || ao.id)}`)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center text-white font-semibold shadow-sm flex-shrink-0">
                          {ao.title?.charAt(0) || 'A'}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 line-clamp-2">{ao.title}</div>
                          {ao.numero_ao && (
                            <div className="text-xs text-gray-500 mt-0.5">N° {ao.numero_ao}</div>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            {getStatusBadge(ao.status)}
                            {daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && (
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                                daysLeft <= 3 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                              }`}>
                                {daysLeft === 0 ? "Aujourd'hui" : `${daysLeft}j restants`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 text-gray-400 flex-shrink-0" />
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {ao.client || '-'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {ao.date_limite_depot || '-'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}