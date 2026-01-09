import { Calendar, Clock, AlertTriangle, Timer, CalendarClock, FileCheck, Eye, FolderCheck, FileText, Calculator, BookOpen, Pencil, Check, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../../api/client';

interface DeadlinesSectionProps {
  data: any;
  publicationDate?: string | null;
  publicationHeure?: string | null;
  aoId?: string;
  onDataUpdate?: (newData: any) => void;
}

// Délais de préparation par type de document (en jours avant la deadline)
const PREPARATION_DEADLINES = {
  dossier_administratif: { days: 3, label: 'Dossier Administratif', icon: FolderCheck, color: 'blue' },
  offre_technique: { days: 2, label: 'Offre Technique', icon: FileText, color: 'purple' },
  offre_financiere: { days: 1, label: 'Offre Financière', icon: Calculator, color: 'emerald' },
  prospectus: { days: 3, label: 'Prospectus', icon: BookOpen, color: 'amber' },
};

export function DeadlinesSection({ data, publicationDate, publicationHeure, aoId, onDataUpdate }: DeadlinesSectionProps) {
  const delais = data?.delais;
  const info = data?.informations_generales;
  const visite = data?.visite_lieux;
  const depot = data?.documentation_technique_depot_physique;

  // États pour l'édition de la date d'ouverture des plis
  const [isEditingDate, setIsEditingDate] = useState(false);
  const [editDate, setEditDate] = useState('');
  const [editHeure, setEditHeure] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Debug: vérifier les données reçues
  console.log('DeadlinesSection - publicationDate:', publicationDate);
  console.log('DeadlinesSection - info?.dates:', info?.dates);
  console.log('DeadlinesSection - data:', data);

  // Handlers pour l'édition
  const handleEditClick = () => {
    // Convertir la date actuelle en format pour input date (YYYY-MM-DD)
    const currentDate = info?.dates?.ouverture_plis?.date || '';
    const currentHeure = info?.dates?.ouverture_plis?.heure || '';
    
    // Essayer de parser la date si elle est au format français
    let formattedDate = '';
    if (currentDate) {
      // Si c'est déjà au format YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}/.test(currentDate)) {
        formattedDate = currentDate.split('T')[0];
      }
    }
    
    setEditDate(formattedDate);
    setEditHeure(currentHeure.replace('h', ':').replace('H', ':') || '10:00');
    setIsEditingDate(true);
  };

  const handleSaveDate = async () => {
    if (!aoId || !editDate) return;
    
    setIsSaving(true);
    try {
      // Formater l'heure
      const heureFormatted = editHeure || '10:00:00';
      const heureFinal = heureFormatted.includes(':') ? heureFormatted : `${heureFormatted}:00`;
      
      // Mettre à jour la date
      await api.appelsOffres.updateJsonData(
        aoId,
        'informations_generales.dates.ouverture_plis.date',
        editDate
      );
      
      // Mettre à jour l'heure
      await api.appelsOffres.updateJsonData(
        aoId,
        'informations_generales.dates.ouverture_plis.heure',
        heureFinal
      );
      
      // Notifier le parent pour rafraîchir les données
      if (onDataUpdate) {
        onDataUpdate({
          ...data,
          informations_generales: {
            ...data.informations_generales,
            dates: {
              ...data.informations_generales?.dates,
              ouverture_plis: {
                ...data.informations_generales?.dates?.ouverture_plis,
                date: editDate,
                heure: heureFinal
              }
            }
          }
        });
      }
      
      setIsEditingDate(false);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditingDate(false);
    setEditDate('');
    setEditHeure('');
  };

  // Fonction pour parser la date limite de dépôt
  const parseDeadlineDate = (dateStr: string | null): Date | null => {
    if (!dateStr) return null;
    try {
      // Essayer différents formats de date
      // Format: "14 Novembre 2025 à 10h" ou "23 Décembre 2025 à 10 heures" ou "14/11/2025"
      const lowerDateStr = dateStr.toLowerCase();
      
      // French months mapping (with accented and non-accented versions)
      const frenchMonths: Record<string, number> = {
        'janvier': 0, 'fevrier': 1, 'février': 1, 'mars': 2, 'avril': 3, 'mai': 4, 'juin': 5,
        'juillet': 6, 'aout': 7, 'août': 7, 'septembre': 8, 'octobre': 9, 'novembre': 10,
        'decembre': 11, 'décembre': 11
      };
      
      // Format "14 Novembre 2025" or "23 Décembre 2025 à 10 heures"
      const frenchMatch = lowerDateStr.match(/(\d{1,2})\s+([a-zéèêëàâäùûüôöîïç]+)\s+(\d{4})/i);
      if (frenchMatch) {
        const day = parseInt(frenchMatch[1]);
        const monthStr = frenchMatch[2].toLowerCase();
        const month = frenchMonths[monthStr];
        const year = parseInt(frenchMatch[3]);
        if (month !== undefined) {
          return new Date(year, month, day);
        }
      }
      
      // Format "14/11/2025" ou "14-11-2025"
      const numericMatch = dateStr.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
      if (numericMatch) {
        const day = parseInt(numericMatch[1]);
        const month = parseInt(numericMatch[2]) - 1;
        const year = parseInt(numericMatch[3]);
        return new Date(year, month, day);
      }
      
      return null;
    } catch {
      return null;
    }
  };

  // Calculer la date de préparation
  const calculatePreparationDate = (deadline: Date, daysBefore: number): Date => {
    const prepDate = new Date(deadline);
    prepDate.setDate(prepDate.getDate() - daysBefore);
    return prepDate;
  };

  // Formater une date
  const formatDate = (date: Date): string => {
    const options: Intl.DateTimeFormatOptions = { 
      weekday: 'short', 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    };
    return date.toLocaleDateString('fr-FR', options);
  };

  // Calculer les jours restants
  const getDaysRemaining = (targetDate: Date): number => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(targetDate);
    target.setHours(0, 0, 0, 0);
    const diffTime = target.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Obtenir le statut de l'échéance
  const getDeadlineStatus = (daysRemaining: number): { status: string; bgColor: string; textColor: string } => {
    if (daysRemaining < 0) {
      return { status: 'En retard', bgColor: 'bg-red-100', textColor: 'text-red-700' };
    } else if (daysRemaining === 0) {
      return { status: "Aujourd'hui", bgColor: 'bg-red-100', textColor: 'text-red-700' };
    } else if (daysRemaining <= 2) {
      return { status: 'Urgent', bgColor: 'bg-orange-100', textColor: 'text-orange-700' };
    } else if (daysRemaining <= 5) {
      return { status: 'Bientôt', bgColor: 'bg-amber-100', textColor: 'text-amber-700' };
    } else {
      return { status: 'À venir', bgColor: 'bg-green-100', textColor: 'text-green-700' };
    }
  };

  const deadlineDate = parseDeadlineDate(info?.dates?.ouverture_plis?.date);

  // Helper pour formater date + heure
  const formatDateTime = (date: string | null | undefined, heure: string | null | undefined) => {
    if (!date) return null;
    if (heure) return `${date} à ${heure}`;
    return date;
  };

  return (
    <div className="space-y-6">
      {/* Dates critiques */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-red-500 to-rose-500 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-lg font-bold text-white">Dates Importantes</h3>
          </div>
        </div>
        
        <div className="p-6 space-y-4">
          {/* Message si aucune date */}
          {!info?.dates?.ouverture_plis?.date && !publicationDate && !visite?.obligatoire && (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Aucune date importante disponible</p>
            </div>
          )}

          {/* Date limite de dépôt */}
          {info?.dates?.ouverture_plis?.date && !isEditingDate && (
            <div className="p-4 bg-red-50 rounded-lg border-l-4 border-red-500">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-red-600 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-gray-800">Date limite de remise des plis</h4>
                    <p className="text-xl font-bold text-red-600 mt-1">
                      {formatDateTime(info.dates.ouverture_plis.date, info.dates.ouverture_plis.heure) || info.dates.ouverture_plis.date}
                    </p>
                    <p className="text-xs text-gray-600 mt-2 italic">
                      NB : Cette date correspond également à la date d'ouverture des plis
                    </p>
                  </div>
                </div>
                {aoId && (
                  <button
                    onClick={handleEditClick}
                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Modifier la date"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Formulaire d'édition de la date */}
          {isEditingDate && (
            <div className="p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-blue-600 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-800 mb-3">Modifier la date d'ouverture des plis</h4>
                  <div className="flex flex-wrap gap-3 items-end">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Heure</label>
                      <input
                        type="time"
                        value={editHeure}
                        onChange={(e) => setEditHeure(e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveDate}
                        disabled={isSaving || !editDate}
                        className="flex items-center gap-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Check className="h-4 w-4" />
                        {isSaving ? 'Enregistrement...' : 'Enregistrer'}
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        disabled={isSaving}
                        className="flex items-center gap-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                      >
                        <X className="h-4 w-4" />
                        Annuler
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Afficher un bouton pour ajouter la date si elle n'existe pas */}
          {!info?.dates?.ouverture_plis?.date && aoId && !isEditingDate && (
            <div className="p-4 bg-gray-50 rounded-lg border-l-4 border-gray-300">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-gray-400" />
                  <div>
                    <h4 className="font-medium text-gray-600">Date limite de remise des plis</h4>
                    <p className="text-sm text-gray-500">Non définie</p>
                  </div>
                </div>
                <button
                  onClick={handleEditClick}
                  className="flex items-center gap-2 px-3 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                  Définir
                </button>
              </div>
            </div>
          )}

          {/* Date de publication */}
          {publicationDate && (
            <div className="p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-gray-800">Date de publication</h4>
                  <p className="text-xl font-bold text-blue-600 mt-1">
                    {formatDateTime(publicationDate, publicationHeure) || publicationDate}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Visite des lieux */}
          {visite?.obligatoire && (
            <div className="p-4 bg-purple-50 rounded-lg border-l-4 border-purple-500">
              <div className="flex items-start gap-3">
                <Eye className="h-5 w-5 text-purple-600 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-gray-800">Visite des lieux</h4>
                  <p className="text-lg font-bold text-purple-600 mt-1">{visite.date || 'Date à confirmer'}</p>
                  {visite.lieu_rdv && (
                    <p className="text-sm text-gray-600 mt-1">RDV: {visite.lieu_rdv}</p>
                  )}
                  {visite.sanction_non_participation && (
                    <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      {visite.sanction_non_participation}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Dépôt physique */}
          {depot?.requis && (
            <div className="p-4 bg-yellow-50 rounded-lg border-l-4 border-yellow-500">
              <div className="flex items-start gap-3">
                <FileCheck className="h-5 w-5 text-yellow-600 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-gray-800">Dépôt physique documents techniques</h4>
                  <div className="flex flex-col gap-1 mt-2">
                    <span className="text-base font-bold text-yellow-700 bg-yellow-100 px-2 py-1 rounded">📅 Date limite : {depot.date_limite_depot || 'Date non spécifiée'}</span>
                    {depot.lieu_depot && (
                      <span className="text-base font-bold text-blue-700 bg-blue-100 px-2 py-1 rounded">📍 Lieu de dépôt : {depot.lieu_depot}</span>
                    )}
                  </div>
                  {depot.documents_concernes && Array.isArray(depot.documents_concernes) && depot.documents_concernes.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <p className="text-xs font-medium text-gray-600">Documents concernés:</p>
                      {depot.documents_concernes.map((doc: any, index: number) => (
                        <div key={index} className="text-xs text-gray-500 ml-2">
                          • {typeof doc === 'string' ? doc : (doc.nom || doc.document || 'Document')}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Échéances de préparation */}
      {deadlineDate && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <CalendarClock className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Planning de Préparation</h3>
                <p className="text-indigo-100 text-sm">Dates limites internes pour chaque partie du dossier</p>
              </div>
            </div>
          </div>
          
          <div className="p-6">
            <div className="grid md:grid-cols-2 gap-4">
              {Object.entries(PREPARATION_DEADLINES).map(([key, config]) => {
                const prepDate = calculatePreparationDate(deadlineDate, config.days);
                const daysRemaining = getDaysRemaining(prepDate);
                const status = getDeadlineStatus(daysRemaining);
                const IconComponent = config.icon;
                
                const colorClasses: Record<string, { bg: string; border: string; iconBg: string; iconText: string; text: string }> = {
                  blue: { bg: 'bg-blue-50', border: 'border-blue-200', iconBg: 'bg-blue-100', iconText: 'text-blue-600', text: 'text-blue-700' },
                  purple: { bg: 'bg-purple-50', border: 'border-purple-200', iconBg: 'bg-purple-100', iconText: 'text-purple-600', text: 'text-purple-700' },
                  emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200', iconBg: 'bg-emerald-100', iconText: 'text-emerald-600', text: 'text-emerald-700' },
                  amber: { bg: 'bg-amber-50', border: 'border-amber-200', iconBg: 'bg-amber-100', iconText: 'text-amber-600', text: 'text-amber-700' },
                };
                
                const colors = colorClasses[config.color];
                
                return (
                  <div 
                    key={key} 
                    className={`p-4 rounded-xl border ${colors.bg} ${colors.border} transition-all hover:shadow-md`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className={`p-2 ${colors.iconBg} rounded-lg`}>
                          <IconComponent className={`h-5 w-5 ${colors.iconText}`} />
                        </div>
                        <div>
                          <h4 className="font-semibold text-gray-800">{config.label}</h4>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {config.days} jour{config.days > 1 ? 's' : ''} avant la deadline
                          </p>
                        </div>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${status.bgColor} ${status.textColor}`}>
                        {status.status}
                      </span>
                    </div>
                    
                    <div className="mt-3 pt-3 border-t border-gray-200/50">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className={`text-lg font-bold ${colors.text}`}>
                            {formatDate(prepDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          {daysRemaining < 0 ? (
                            <p className="text-sm font-medium text-red-600">
                              {Math.abs(daysRemaining)} jour{Math.abs(daysRemaining) > 1 ? 's' : ''} de retard
                            </p>
                          ) : daysRemaining === 0 ? (
                            <p className="text-sm font-medium text-red-600">
                              Échéance aujourd'hui !
                            </p>
                          ) : (
                            <p className="text-sm font-medium text-gray-600">
                              <span className={`${daysRemaining <= 2 ? 'text-orange-600' : ''}`}>
                                {daysRemaining} jour{daysRemaining > 1 ? 's' : ''} restant{daysRemaining > 1 ? 's' : ''}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Rappel de la deadline finale */}
            <div className="mt-4 p-4 bg-gradient-to-r from-red-50 to-rose-50 rounded-xl border border-red-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-700">
                    <span className="font-semibold">Date limite de dépôt finale :</span>{' '}
                    <span className="font-bold text-red-600">{info?.date_limite_depot}</span>
                  </p>
                  {getDaysRemaining(deadlineDate) >= 0 && (
                    <p className="text-xs text-gray-500 mt-0.5">
                      {getDaysRemaining(deadlineDate)} jour{getDaysRemaining(deadlineDate) > 1 ? 's' : ''} restant{getDaysRemaining(deadlineDate) > 1 ? 's' : ''} avant la soumission
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Délais d'exécution */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Timer className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-lg font-bold text-white">Délais Contractuels</h3>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-5 bg-blue-50 rounded-xl border border-blue-100">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-5 w-5 text-blue-600" />
                <h4 className="font-medium text-gray-700">Délai d'exécution</h4>
              </div>
              <p className="text-2xl font-bold text-blue-700">{delais?.delai_execution || 'Non spécifié'}</p>
            </div>
            <div className="p-5 bg-teal-50 rounded-xl border border-teal-100">
              <div className="flex items-center gap-2 mb-2">
                <Timer className="h-5 w-5 text-teal-600" />
                <h4 className="font-medium text-gray-700">Validité des offres</h4>
              </div>
              <p className="text-2xl font-bold text-teal-700">{delais?.delai_validite_offres || 'Non spécifié'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}