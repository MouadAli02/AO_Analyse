import React, { useState, useMemo, useEffect } from 'react';
import { AOData, StatutAO } from '../types';
import { aoService } from '../services/api';
import { AddAOModal } from './AddAOModal';
import { UserMenu } from './UserMenu';
import { 
  Building2, 
  MapPin, 
  Calendar, 
  ArrowRight,
  LayoutGrid,
  Layers,
  Search,
  Filter,
  BarChart3,
  TrendingUp,
  AlertTriangle,
  Clock,
  PieChart,
  Wallet,
  ChevronDown,
  ChevronUp,
  X,
  Trash2,
  Plus
} from 'lucide-react';

interface AODashboardProps {
  aos: AOData[];
  onSelect: (ao: AOData) => void;
  onDelete?: (aoId: string) => void;
  onRefresh?: () => void;
  user?: {
    name: string;
    email: string;
    picture?: string;
    role?: string;
  };
  onLogout?: () => void;
  onShowAdminUsers?: () => void;
  onShowAdminPermissions?: () => void;
  onShowStats?: () => void;
}

export const AODashboard: React.FC<AODashboardProps> = ({ aos, onSelect, onDelete, onRefresh, user, onLogout, onShowAdminUsers, onShowAdminPermissions, onShowStats }) => {
    const statusTabs = [
      { id: 'all', label: 'Tous' },
      { id: 'Nouveau', label: 'Nouveau' },
      { id: 'en_cours', label: 'En préparation' },
      { id: 'depose', label: 'Déposé' },
      { id: 'Attribué', label: 'Attribué' },
      { id: 'gagne', label: 'Approuvé' },
      { id: 'perdu', label: 'Non Attribué' },
    ];
  // Auto-refresh AO list every 10 seconds
  useEffect(() => {
    if (!onRefresh) return;
    const interval = setInterval(() => {
      onRefresh();
    }, 10000); // 10 seconds
    return () => clearInterval(interval);
  }, [onRefresh]);
  // Pour sélection multiple : tableau de StatutAO ou 'all'
  const [filterStatus, setFilterStatus] = useState<(StatutAO | 'all')[]>(['all']);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' });
  const [searchTerm, setSearchTerm] = useState('');  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const parseCurrency = (v: any): number => {
    if (v === null || v === undefined || v === '') return 0;
    const parseSingle = (input: string): number => {
      let s = String(input).replace(/[^0-9,\.\-]/g, '');
      s = s.replace(/\s+/g, '');
      const lastDot = s.lastIndexOf('.');
      const lastComma = s.lastIndexOf(',');
      let decimalSep: string | null = null;
      if (lastDot !== -1 && lastComma !== -1) {
        decimalSep = lastDot > lastComma ? '.' : ',';
      } else if (lastComma !== -1) {
        const after = s.length - lastComma - 1;
        decimalSep = after === 3 ? null : ',';
      } else if (lastDot !== -1) {
        const after = s.length - lastDot - 1;
        decimalSep = after === 3 ? null : '.';
      }
      let normalized = s;
      if (decimalSep) {
        const thousandsSep = decimalSep === '.' ? ',' : '.';
        normalized = normalized.split(thousandsSep).join('');
        if (decimalSep === ',') normalized = normalized.split('.').join('');
        normalized = normalized.replace(decimalSep, '.');
      } else {
        normalized = normalized.replace(/[.,]/g, '');
      }
      const n = parseFloat(normalized);
      return isNaN(n) ? 0 : n;
    };

    if (typeof v === 'number') return v;
    if (Array.isArray(v)) return v.reduce((a, b) => a + parseCurrency(b), 0);
    if (typeof v === 'string') {
      const matches = v.match(/[0-9]+(?:[\s\.,][0-9]{1,3})*(?:[\.,][0-9]{1,})?/g);
      if (!matches) return 0;
      return matches.reduce((sum, m) => sum + parseSingle(m), 0);
    }
    return 0;
  };

  const tryParseDate = (s: string): Date | null => {
    if (!s) return null;
    // Log temporaire pour debug
    // eslint-disable-next-line no-console
    // ISO ou format standard JS
    let iso = new Date(s);
    if (!isNaN(iso.getTime())) return iso;
    // Format JJ/MM/AAAA ou JJ-MM-AAAA
    let m = String(s).match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[^\d]*(\d{1,2})(?::(\d{2}))?)?/);
    if (m) {
      const day = parseInt(m[1], 10);
      const month = parseInt(m[2], 10) - 1;
      const year = parseInt(m[3], 10);
      const hour = m[4] ? parseInt(m[4], 10) : 0;
      const minute = m[5] ? parseInt(m[5], 10) : 0;
      return new Date(year, month, day, hour, minute);
    }
    // Format JJ mois AAAA (ex: 06 février 2026)
    m = String(s).match(/(\d{1,2})\s+([a-zA-Zéûîôàèù]+)\s+(\d{4})/);
    if (m) {
      const day = parseInt(m[1], 10);
      const months = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
      const month = months.findIndex(mois => m[2].toLowerCase().startsWith(mois.slice(0,3)));
      const year = parseInt(m[3], 10);
      if (month !== -1) return new Date(year, month, day);
    }
    return null;
  };

  const handleAddSuccess = () => {
    if (onRefresh) {
      onRefresh();
    }
  };
  // Stats calculation
  const stats = useMemo(() => {
    const total = aos.length;
    const totalBudget = aos.reduce((acc, ao) => {
      const lots = ao.lots || [];
      return acc + lots.reduce((sum, lot) => sum + parseCurrency(lot.budget_previsionnel), 0);
    }, 0);
    // Urgency threshold set to 5 days
    const urgent = aos.filter(ao => {
      const dates = ao.informations_generales?.dates?.ouverture_plis;
      if (!dates || !dates.date) return false;
      const parsedDate = tryParseDate(dates.date);
      if (!parsedDate) return false;
      const days = Math.ceil((parsedDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      return days < 5 && days >= 0;
    }).length;
    return { total, totalBudget, urgent };
  }, [aos]);

  // N'afficher que les AO dont le status technique est exactement 'completed' (parsés)
  const filteredAOs = useMemo(() => {
    return aos.filter(ao => {
      // 0. Afficher uniquement si status === 'completed'
      if (ao.status !== 'completed') {
        return false;
      }
      // 1. Filter by Status métier (multi)
      const statusMetier = ao.suivi_interne?.status_metier;
      if (!filterStatus.includes('all') && (!statusMetier || !filterStatus.includes(statusMetier))) {
        return false;
      }
      // 2. Filter by Search Term (Client or Object or Number)
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const info = ao.informations_generales || {};
        const match = 
          (info.client?.toLowerCase().includes(term)) ||
          (info.objet?.toLowerCase().includes(term)) ||
          (info.numero_ao?.toLowerCase().includes(term));
        if (!match) return false;
      }
      // 3. Filter by Date Range (Ouverture des plis)
      const dates = ao.informations_generales?.dates?.ouverture_plis;
      const dateOuverture = dates?.date;
      // On compare les chaînes YYYY-MM-DD directement pour éviter les problèmes de timezone
      if (dateRange.start && dateOuverture) {
        if (dateOuverture < dateRange.start) return false;
      }
      if (dateRange.end && dateOuverture) {
        if (dateOuverture > dateRange.end) return false;
      }
      return true;
    });
  }, [aos, filterStatus, dateRange, searchTerm]);

  const getStatusColor = (status: StatutAO) => {
    switch (status) {
      case 'Nouveau': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'en_cours': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'depose': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Attribué': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'gagne': return 'bg-green-500 text-white border-green-600';
      case 'Non Attribué': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const handleDeleteAO = async (e: React.MouseEvent, ao: AOData) => {
    e.stopPropagation(); // Empêcher l'ouverture de la carte
    
    if (!ao.id) return;
    
    const confirmed = window.confirm(
      `Êtes-vous sûr de vouloir supprimer cet appel d'offres ?\n\nNumero: ${ao.informations_generales?.numero_ao || 'N/A'}\nClient: ${ao.informations_generales?.client || 'N/A'}\n\nCette action est irréversible.`
    );
    
    if (confirmed) {
      try {
        await aoService.delete(ao.id);
        if (onDelete) {
          onDelete(ao.id);
        }
        alert('Appel d\'offres supprimé avec succès');
      } catch (error: any) {
        if (error?.status === 403) {
          alert('⛔ Accès refusé\n\nSeuls les administrateurs peuvent supprimer des appels d\'offres.');
        } else {
          alert('Erreur lors de la suppression: ' + (error?.message || 'Erreur inconnue'));
        }
        console.error(error);
      }
    }
  };

  const getStatusLabel = (status: StatutAO) => {
    switch (status) {
      case 'Nouveau': return 'Nouveau';
      case 'en_cours': return 'En préparation';
      case 'depose': return 'Déposé';
      case 'Attribué': return 'Attribué';
      case 'gagne': return 'Approuvé';
      case 'Non Attribué': return 'Non Attribué';
      default: return status;
    }
  };

  const formatBudget = (val: number) => {
    if (typeof val !== 'number' || isNaN(val)) return 'N/A';
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)} M`;
    return `${(val / 1000).toFixed(0)} K`;
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Top Bar / Navigation */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20">
                 <LayoutGrid className="w-6 h-6" />
               </div>
               <div>
                  <h1 className="text-xl font-bold text-gray-900 leading-none">AOO Gouvernance</h1>
                  <p className="text-xs text-gray-500 mt-1">Pilotage des Appels d'Offres</p>
               </div>
            </div>
            
            <div className="flex items-center gap-3">
              {onShowStats && (
                <button
                  onClick={onShowStats}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors border border-indigo-200 shadow-sm"
                >
                  <BarChart3 className="w-4 h-4" />
                  Statistiques
                </button>
              )}
              {user && onLogout && (
                <UserMenu user={user} onLogout={onLogout} onShowAdminUsers={onShowAdminUsers} onShowAdminPermissions={onShowAdminPermissions} />
              )}
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Rechercher (Client, Objet...)" 
                  className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64 shadow-sm"
                />
              </div>
              <button 
                onClick={() => setIsAddModalOpen(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Nouvel AO
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
         <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
               <div>
                 <p className="text-sm font-medium text-gray-500">Total budget estimatif</p>
                 <p className="text-2xl font-bold text-gray-900 mt-1">{formatBudget(stats.totalBudget)}</p>
               </div>
               <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600">
                  <Wallet className="w-6 h-6" />
               </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
               <div>
                 <p className="text-sm font-medium text-gray-500">Appels d'offres</p>
                 <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
               </div>
               <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600">
                  <BarChart3 className="w-6 h-6" />
               </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
               <div>
                 <p className="text-sm font-medium text-gray-500">Urgences (&lt; 5j)</p>
                 <p className="text-2xl font-bold text-gray-900 mt-1">{stats.urgent}</p>
               </div>
               <div className="w-12 h-12 bg-amber-50 rounded-full flex items-center justify-center text-amber-600">
                  <AlertTriangle className="w-6 h-6" />
               </div>
            </div>
         </div>

         {/* Filters Bar */}
         <div className="flex flex-col gap-4 mb-6">
           <div className="flex items-center justify-between overflow-x-auto pb-2 gap-4">
              <div className="flex items-center gap-2">
                {/* Sélection multiple : chaque bouton toggle l'état */}
                {statusTabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setFilterStatus(prev => {
                        // Si "all" est cliqué, on sélectionne uniquement "all"
                        if (tab.id === 'all') return ['all'];
                        // Si "all" est sélectionné, on le retire
                        let next = prev.filter(s => s !== 'all');
                        // Toggle le statut
                        if (next.includes(tab.id as any)) {
                          next = next.filter(s => s !== tab.id);
                        } else {
                          next = [...next, tab.id as any];
                        }
                        // Si plus rien n'est sélectionné, on revient à "all"
                        if (next.length === 0) return ['all'];
                        return next;
                      });
                    }}
                    className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors border ${
                      filterStatus.includes(tab.id as any)
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              
              <button 
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className={`flex items-center gap-2 text-sm px-4 py-2 rounded-lg transition-colors border ${showAdvancedFilters ? 'bg-gray-100 border-gray-300 text-gray-900' : 'bg-white border-transparent text-gray-500 hover:text-gray-900'}`}
              >
                 <Filter className="w-4 h-4" />
                 <span>Filtres avancés</span>
                 {showAdvancedFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
           </div>

           {/* Advanced Filters Panel */}
           {showAdvancedFilters && (
             <div className="bg-white rounded-xl border border-gray-200 p-4 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex flex-col sm:flex-row gap-6 items-end">
                   <div className="space-y-1.5 w-full sm:w-auto">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Date d'ouverture (Du)</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input 
                          type="date"
                          value={dateRange.start}
                          onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                          className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                   </div>
                   <div className="space-y-1.5 w-full sm:w-auto">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Date d'ouverture (Au)</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input 
                          type="date"
                          value={dateRange.end}
                          onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                          className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                   </div>
                   
                   {(dateRange.start || dateRange.end) && (
                     <button 
                       onClick={() => setDateRange({ start: '', end: '' })}
                       className="text-sm text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg transition-colors flex items-center gap-1 h-[38px]"
                     >
                       <X className="w-4 h-4" />
                       Effacer les dates
                     </button>
                   )}
                </div>
             </div>
           )}
         </div>

         {/* Cards Grid */}
         {filteredAOs.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-200">
               <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
               <h3 className="text-lg font-medium text-gray-900">Aucun résultat trouvé</h3>
               <p className="text-gray-500">Essayez de modifier vos filtres.</p>
            </div>
         ) : (
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAOs.map((ao, idx) => {
              const lots = ao.lots || [];
              const budget = lots.reduce((acc, l) => acc + parseCurrency(l.budget_previsionnel), 0);
              const dateOuverture = ao.informations_generales?.dates?.ouverture_plis?.date;
              const parsedDate = dateOuverture ? tryParseDate(dateOuverture) : null;
              const daysLeft = parsedDate ? Math.ceil((parsedDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : NaN;
              // Format date (ex: 23/01/2026)
              const dateFormatted = parsedDate ? parsedDate.toLocaleDateString('fr-FR') : null;
              let dateState = '';
              let dateStateClass = 'text-gray-400';
              if (isNaN(daysLeft)) {
                dateState = 'N/A';
              } else if (daysLeft < 0) {
                dateState = 'dépassé';
                dateStateClass = 'text-red-600';
              } else {
                dateState = `${daysLeft}j restants`;
                if (daysLeft < 15) dateStateClass = 'text-red-600';
                else dateStateClass = 'text-gray-400';
              }
              return (
                <div 
                  key={idx} 
                  onClick={() => onSelect(ao)}
                  className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl hover:border-blue-200 transition-all cursor-pointer group flex flex-col h-full relative overflow-hidden"
                >
                  {/* Priority Indicator */}
                  {ao.suivi_interne?.priorite === 'haute' && (
                    <div className="absolute top-0 right-0 w-16 h-16 pointer-events-none overflow-hidden">
                      <div className="absolute top-[10px] right-[-20px] transform rotate-45 bg-red-500 text-white text-[10px] font-bold py-1 w-24 text-center shadow-md">
                        URGENT
                      </div>
                    </div>
                  )}

                  <div className="p-6 flex-1 flex flex-col">
                    {/* Card Header */}
                    <div className="flex justify-between items-start mb-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider border ${getStatusColor(ao.suivi_interne?.status_metier || 'Nouveau')}`}>
                        {getStatusLabel(ao.suivi_interne?.status_metier || 'Nouveau')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-gray-400 mt-1">
                          {(() => {
                            const n = ao.informations_generales?.numero_ao;
                            if (typeof n === 'string') return n.split('/')[0];
                            if (n && typeof n === 'object') {
                              if (typeof n.valeur === 'string') return n.valeur;
                              if (typeof n.reference === 'string') return n.reference;
                              return JSON.stringify(n);
                            }
                            if (n !== undefined && n !== null) return String(n);
                            return 'N/A';
                          })()}
                        </span>
                        <button
                          onClick={(e) => handleDeleteAO(e, ao)}
                          className="p-1.5 hover:bg-red-50 rounded-lg transition-colors text-red-600 opacity-0 group-hover:opacity-100"
                          title="Supprimer l'appel d'offres"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Title & Client */}
                    <div className="mb-6 flex-1">
                      <h3 className="text-base font-bold text-gray-900 mb-2 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors" style={{ wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                        {(() => {
                          const o = ao.informations_generales?.objet;
                          if (typeof o === 'string') return o;
                          if (o && typeof o === 'object') {
                            if (typeof o.valeur === 'string') return o.valeur;
                            if (typeof o.reference === 'string') return o.reference;
                            return JSON.stringify(o);
                          }
                          if (o !== undefined && o !== null) return String(o);
                          return 'Sans titre';
                        })()}
                      </h3>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                          <span className="truncate">{
                            (() => {
                              const c = ao.informations_generales?.client;
                              if (typeof c === 'string') return c;
                              if (c && typeof c === 'object') {
                                if (typeof c.valeur === 'string') return c.valeur;
                                if (typeof c.reference === 'string') return c.reference;
                                return JSON.stringify(c);
                              }
                              if (c !== undefined && c !== null) return String(c);
                              return 'Client inconnu';
                            })()
                          }</span>
                        </div>
                        {ao.informations_generales?.maitre_ouvrage_delegue && (
                          <div className="flex items-center gap-2 text-xs text-gray-400 pl-6">
                            <span className="truncate">MOD: {ao.informations_generales.maitre_ouvrage_delegue}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-2 gap-4 mb-5 pt-4 border-t border-gray-100 border-dashed">
                      <div>
                        <span className="block text-xs text-gray-400 mb-1">Budget Est.</span>
                        <span className="block text-sm font-bold text-gray-900">{formatBudget(budget)}</span>
                      </div>
                      <div>
                        <span className="block text-xs text-gray-400 mb-1">Date Limite</span>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
                            <Clock className="w-3.5 h-3.5" />
                            <span className="font-bold">{dateFormatted || 'N/A'}</span>
                          </div>
                          {dateFormatted && (
                            <span className={`text-xs mt-0.5 font-bold ${dateStateClass}`}>{dateState}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Lot Info */}
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-4 bg-gray-50 p-2 rounded-lg">
                      <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" />
                          <span>{ao.informations_generales?.alloti ? `${ao.informations_generales.nbre_lots || 0} Lots` : 'Lot Unique'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span className="truncate max-w-[100px]">{
                            (() => {
                              const s = ao.informations_generales?.secteur_activite;
                              if (typeof s === 'string') return s.split('/')[0];
                              if (s && typeof s === 'object') {
                                if (typeof s.valeur === 'string') return s.valeur;
                                if (typeof s.reference === 'string') return s.reference;
                                return JSON.stringify(s);
                              }
                              if (s !== undefined && s !== null) return String(s);
                              return 'N/A';
                            })()
                          }</span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-auto">
                      <div className="flex justify-between items-end mb-1">
                        <span className="text-xs font-medium text-gray-600">Progression</span>
                        <span className="text-xs font-bold text-blue-600">{ao.suivi_interne?.progression || 0}%</span>
                      </div>
                      <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${(ao.suivi_interne?.progression || 0) === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`} 
                          style={{ width: `${ao.suivi_interne?.progression || 0}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
           </div>
         )}
      </div>

      {/* Modal d'ajout d'AO */}
      <AddAOModal 
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleAddSuccess}
      />
    </div>
  );
};