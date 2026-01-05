import { Calendar, DollarSign, Building2, FileText, Clock, AlertCircle, FolderCheck, Calculator, BookOpen, AlertTriangle } from 'lucide-react';

interface TenderHeaderProps {
  data: any;
}

// Délais de préparation par type de document (en jours avant la deadline)
const PREPARATION_DEADLINES = [
  { key: 'dossier_administratif', days: 3, label: 'Dossier Admin.', icon: FolderCheck, color: 'blue' },
  { key: 'prospectus', days: 3, label: 'Prospectus', icon: BookOpen, color: 'amber' },
  { key: 'offre_technique', days: 2, label: 'Offre Tech.', icon: FileText, color: 'purple' },
  { key: 'offre_financiere', days: 1, label: 'Offre Fin.', icon: Calculator, color: 'emerald' },
];

export function TenderHeader({ data }: TenderHeaderProps) {
  const info = data?.informations_generales;
  const garanties = data?.conditions_financieres;

  // Parse deadline date with multiple formats support
  const parseDeadlineDate = (): Date | null => {
    const dateStr = info?.dates?.remise_plis?.date || info?.dates?.ouverture_plis?.date;
    if (!dateStr) return null;
    try {
      const dateStrLower = dateStr.toLowerCase();
      
      // French months mapping (with accented and non-accented versions)
      const frenchMonths: Record<string, number> = {
        'janvier': 0, 'fevrier': 1, 'février': 1, 'mars': 2, 'avril': 3, 'mai': 4, 'juin': 5,
        'juillet': 6, 'aout': 7, 'août': 7, 'septembre': 8, 'octobre': 9, 'novembre': 10, 
        'decembre': 11, 'décembre': 11
      };
      
      // Format "14 Novembre 2025" or "23 Décembre 2025 à 10 heures"
      const frenchMatch = dateStrLower.match(/(\d{1,2})\s+([a-zéèêëàâäùûüôöîïç]+)\s+(\d{4})/i);
      if (frenchMatch) {
        const day = parseInt(frenchMatch[1]);
        const monthStr = frenchMatch[2].toLowerCase();
        const month = frenchMonths[monthStr];
        const year = parseInt(frenchMatch[3]);
        if (month !== undefined) {
          return new Date(year, month, day);
        }
      }
      
      // Format DD/MM/YYYY
      const dateMatch = dateStrLower.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (dateMatch) {
        const [, day, month, year] = dateMatch;
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
      
      // Format YYYY-MM-DD (ISO)
      const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (isoMatch) {
        const [, year, month, day] = isoMatch;
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
      
      return null;
    } catch {
      return null;
    }
  };

  const deadlineDate = parseDeadlineDate();

  // Calculate days until deadline
  const getDaysUntilDeadline = () => {
    if (!deadlineDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(deadlineDate);
    deadline.setHours(0, 0, 0, 0);
    const diffTime = deadline.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Get preparation deadlines with urgency status
  const getPreparationStatus = () => {
    if (!deadlineDate) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return PREPARATION_DEADLINES.map(item => {
      const prepDate = new Date(deadlineDate);
      prepDate.setDate(prepDate.getDate() - item.days);
      prepDate.setHours(0, 0, 0, 0);
      
      const daysRemaining = Math.ceil((prepDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      
      return {
        ...item,
        prepDate,
        daysRemaining,
        isOverdue: daysRemaining < 0,
        isUrgent: daysRemaining >= 0 && daysRemaining <= 2,
        isToday: daysRemaining === 0
      };
    }).sort((a, b) => a.daysRemaining - b.daysRemaining);
  };

  const daysLeft = getDaysUntilDeadline();
  const prepStatus = getPreparationStatus();
  const urgentItems = prepStatus.filter(item => item.isOverdue || item.isUrgent || item.isToday);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6 animate-fadeIn">
      {/* Top colored bar */}
      <div className="h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600"></div>
      
      <div className="p-6">
        {/* Header section */}
        <div className="flex items-start gap-4 mb-6">
          <div className="p-3 bg-blue-100 rounded-lg">
            <Building2 className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-blue-600 uppercase tracking-wide">Appel d'Offres</span>
              <span className="text-gray-300">•</span>
              <span className="text-xs text-gray-500">N° {info?.numero_ao}</span>
            </div>
            <h1 className="text-xl font-bold text-gray-900">{info?.client}</h1>
          </div>
          
          {/* Deadline badge */}
          {daysLeft !== null && (
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold ${
              daysLeft < 0 
                ? 'bg-red-100 text-red-700' 
                : daysLeft <= 7 
                  ? 'bg-amber-100 text-amber-700' 
                  : 'bg-emerald-100 text-emerald-700'
            }`}>
              {daysLeft < 0 ? (
                <>
                  <AlertCircle className="h-4 w-4" />
                  Expiré
                </>
              ) : daysLeft === 0 ? (
                <>
                  <Clock className="h-4 w-4" />
                  Aujourd'hui
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4" />
                  {daysLeft} jour{daysLeft > 1 ? 's' : ''} restant{daysLeft > 1 ? 's' : ''}
                </>
              )}
            </div>
          )}
        </div>
        
        {/* Object section */}
        <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2">Objet du marché</h2>
          <p className="text-gray-800 leading-relaxed">{info?.objet}</p>
        </div>

        {/* Key information grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-4 w-4 text-red-500" />
              <span className="text-xs text-gray-500 uppercase tracking-wide">Date limite</span>
            </div>
            <p className="font-semibold text-gray-900">{info?.dates?.remise_plis?.date || info?.dates?.ouverture_plis?.date || '-'}</p>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-blue-500" />
              <span className="text-xs text-gray-500 uppercase tracking-wide">Type</span>
            </div>
            <p className="font-semibold text-gray-900">{info?.type_ao || '-'}</p>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4 text-emerald-500" />
              <span className="text-xs text-gray-500 uppercase tracking-wide">Budget</span>
            </div>
            <p className="font-semibold text-gray-900 text-sm">
              {info?.budget_previsionnel || '-'}
            </p>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4 text-amber-500" />
              <span className="text-xs text-gray-500 uppercase tracking-wide">Caution</span>
            </div>
            <p className="font-semibold text-gray-900">{garanties?.cautionnement_provisoire?.montant || '-'}</p>
          </div>
        </div>

        {/* Preparation deadlines - always visible */}
        {deadlineDate && prepStatus.length > 0 && (
          <div className={`mt-6 p-4 rounded-xl border ${
            urgentItems.length > 0 
              ? 'bg-gradient-to-r from-orange-50 to-red-50 border-orange-200' 
              : 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200'
          }`}>
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${urgentItems.length > 0 ? 'bg-orange-100' : 'bg-blue-100'}`}>
                {urgentItems.length > 0 
                  ? <AlertTriangle className="h-5 w-5 text-orange-600" />
                  : <Clock className="h-5 w-5 text-blue-600" />
                }
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-3">Échéances de préparation</h3>
                <div className="flex flex-wrap gap-2">
                  {prepStatus.map(item => {
                    const IconComponent = item.icon;
                    const isUrgentItem = item.isOverdue || item.isToday || item.isUrgent;
                    return (
                      <div 
                        key={item.key}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border ${
                          item.isOverdue 
                            ? 'bg-red-100 text-red-700 border-red-200' 
                            : item.isToday 
                              ? 'bg-orange-100 text-orange-700 border-orange-200'
                              : item.isUrgent
                                ? 'bg-amber-100 text-amber-700 border-amber-200'
                                : 'bg-white text-gray-700 border-gray-200'
                        }`}
                      >
                        <IconComponent className={`h-4 w-4 ${
                          item.isOverdue ? 'text-red-600' 
                          : item.isToday ? 'text-orange-600' 
                          : item.isUrgent ? 'text-amber-600' 
                          : 'text-gray-500'
                        }`} />
                        <span>{item.label}</span>
                        <span className={`text-xs ${isUrgentItem ? 'font-semibold' : 'opacity-75'}`}>
                          {item.isOverdue 
                            ? `(${Math.abs(item.daysRemaining)}j retard)` 
                            : item.isToday 
                              ? "(aujourd'hui)" 
                              : `(${item.daysRemaining}j)`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}