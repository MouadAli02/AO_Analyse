import React, { useMemo, useState } from 'react';
import { FileText, Clock, Send, Award, TrendingUp, TrendingDown, BarChart3, ChevronDown, ChevronUp, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { AOData, StatutAO } from '../types';

interface StatsDashboardProps {
  aos: AOData[];
  onSelectAO?: (ao: AOData) => void;
}

interface StatCard {
  status: StatutAO;
  label: string;
  count: number;
  color: string;
  bgColor: string;
  icon: React.ElementType;
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({ aos, onSelectAO }) => {
  const [expandedAOIds, setExpandedAOIds] = useState<Set<string>>(new Set());

  const stats = useMemo(() => {
    const counts: Record<StatutAO, number> = {
      brouillon: 0,
      en_cours: 0,
      depose: 0,
      attributaire: 0,
      gagne: 0,
      perdu: 0
    };

    aos.forEach(ao => {
      const status = ao.suivi_interne?.status_metier;
      if (status && status in counts) {
        counts[status]++;
      }
    });

    return counts;
  }, [aos]);

  const toggleAOExpansion = (aoId: string) => {
    setExpandedAOIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(aoId)) {
        newSet.delete(aoId);
      } else {
        newSet.add(aoId);
      }
      return newSet;
    });
  };

  // Calculer la progression d'une enveloppe
  const calculateEnveloppeProgress = (ao: AOData, enveloppeNum: 1 | 2 | 3): number => {
    if (!ao.ui_state?.docStatus) return 0;
    
    const enveloppeKey = `enveloppe_${enveloppeNum}`;
    let totalDocs = 0;
    let uploadedDocs = 0;

    // Compter les documents de l'enveloppe
    ao.lots?.forEach(lot => {
      const enveloppe = lot[`enveloppe_${enveloppeNum}` as keyof typeof lot] as any;
      if (enveloppe) {
        Object.values(enveloppe).forEach((section: any) => {
          if (section?.documents_requis) {
            totalDocs += section.documents_requis.length;
            section.documents_requis.forEach((doc: any, idx: number) => {
              const docKey = `${lot.numero_lot}_env${enveloppeNum}_${idx}`;
              if (ao.ui_state?.docStatus?.[docKey] === 'uploaded' || ao.ui_state?.docStatus?.[docKey] === 'validated') {
                uploadedDocs++;
              }
            });
          }
        });
      }
    });

    return totalDocs > 0 ? Math.round((uploadedDocs / totalDocs) * 100) : 0;
  };

  const total = aos.length;
  const inProgress = stats.brouillon + stats.en_cours + stats.depose + stats.attributaire;
  const completed = stats.gagne + stats.perdu;
  const successRate = completed > 0 ? ((stats.gagne / completed) * 100).toFixed(1) : '0';

  const statCards: StatCard[] = [
    {
      status: 'brouillon',
      label: 'Brouillon',
      count: stats.brouillon,
      color: 'text-gray-600',
      bgColor: 'bg-gray-100',
      icon: FileText
    },
    {
      status: 'en_cours',
      label: 'En préparation',
      count: stats.en_cours,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      icon: Clock
    },
    {
      status: 'depose',
      label: 'Déposé',
      count: stats.depose,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
      icon: Send
    },
    {
      status: 'attributaire',
      label: 'Attributaire',
      count: stats.attributaire,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
      icon: Award
    },
    {
      status: 'gagne',
      label: 'Appouvé',
      count: stats.gagne,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
      icon: TrendingUp
    },
    {
      status: 'perdu',
      label: 'Perdu',
      count: stats.perdu,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
      icon: TrendingDown
    }
  ];

  return (
    <div className="space-y-6">
      {/* Titre du dashboard */}
      <div className="flex items-center gap-3">
        <BarChart3 className="w-8 h-8 text-indigo-600" />
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Tableau de bord</h2>
          <p className="text-sm text-gray-500">{total} appels d'offres au total</p>
        </div>
      </div>

      {/* Statistiques globales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-indigo-100 text-sm font-medium">Total AO</p>
              <p className="text-4xl font-bold mt-2">{total}</p>
            </div>
            <FileText className="w-12 h-12 text-indigo-200 opacity-80" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium">En cours</p>
              <p className="text-4xl font-bold mt-2">{inProgress}</p>
            </div>
            <Clock className="w-12 h-12 text-blue-200 opacity-80" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-sm font-medium">Taux de réussite</p>
              <p className="text-4xl font-bold mt-2">{successRate}%</p>
              <p className="text-green-100 text-xs mt-1">{stats.gagne}/{completed} Appouvés</p>
            </div>
            <TrendingUp className="w-12 h-12 text-green-200 opacity-80" />
          </div>
        </div>
      </div>

      {/* Statistiques détaillées par statut */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Répartition par statut</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {statCards.map(card => {
            const Icon = card.icon;
            const percentage = total > 0 ? ((card.count / total) * 100).toFixed(0) : '0';
            
            return (
              <div
                key={card.status}
                className="bg-white rounded-xl border-2 border-gray-100 p-4 hover:shadow-lg transition-all duration-200"
              >
                <div className={`${card.bgColor} rounded-lg p-3 mb-3 inline-flex`}>
                  <Icon className={`w-6 h-6 ${card.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{card.count}</p>
                  <p className="text-sm font-medium text-gray-600 mt-1">{card.label}</p>
                  <p className="text-xs text-gray-400 mt-1">{percentage}% du total</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Menu pliant de tous les AO avec état d'avancement des enveloppes */}
      <div className="bg-white rounded-xl border-2 border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">Liste des appels d'offres - État d'avancement par enveloppe</h3>
        <div className="space-y-3">
          {aos.map((ao) => {
            const isExpanded = expandedAOIds.has(ao.id || '');
            const statusCard = statCards.find(c => c.status === ao.suivi_interne?.status_metier);
            const StatusIcon = statusCard?.icon || FileText;
            
            // Calculer les progressions des enveloppes
            const env1Progress = calculateEnveloppeProgress(ao, 1);
            const env2Progress = calculateEnveloppeProgress(ao, 2);
            const env3Progress = calculateEnveloppeProgress(ao, 3);
            
            return (
              <div key={ao.id} className="border-2 border-gray-100 rounded-lg overflow-hidden">
                {/* Header du menu pliant */}
                <button
                  onClick={() => toggleAOExpansion(ao.id || '')}
                  className="w-full bg-gray-50 hover:bg-gray-100 p-4 flex items-center justify-between transition-all duration-200"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <StatusIcon className={`w-5 h-5 ${statusCard?.color || 'text-gray-600'}`} />
                    <div className="text-left flex-1">
                      <p className="font-semibold text-gray-900">
                        {ao.informations_generales?.objet || 'Sans titre'}
                      </p>
                      <div className="flex gap-4 mt-1 text-xs text-gray-600">
                        {ao.informations_generales?.numero_ao && (
                          <span>N° {ao.informations_generales.numero_ao}</span>
                        )}
                        {ao.informations_generales?.client && (
                          <span>• {ao.informations_generales.client}</span>
                        )}
                        {ao.suivi_interne?.status_metier && (
                          <span className={`${statusCard?.color} font-medium`}>
                            • {statusCard?.label}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>

                {/* Détail des enveloppes */}
                {isExpanded && (
                  <div className="bg-white p-6 border-t-2 border-gray-100">
                    <div className="space-y-4">
                      {/* Enveloppe 1 - Administratif */}
                      <div className="bg-blue-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <FileText className="w-5 h-5 text-blue-600" />
                            <span className="font-semibold text-blue-900">Enveloppe 1 - Administratif & Technique</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {env1Progress === 100 ? (
                              <CheckCircle2 className="w-5 h-5 text-green-600" />
                            ) : env1Progress > 0 ? (
                              <AlertCircle className="w-5 h-5 text-orange-600" />
                            ) : (
                              <XCircle className="w-5 h-5 text-gray-400" />
                            )}
                            <span className="text-sm font-bold text-blue-900">{env1Progress}%</span>
                          </div>
                        </div>
                        <div className="w-full bg-blue-200 rounded-full h-3 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                            style={{ width: `${env1Progress}%` }}
                          />
                        </div>
                      </div>

                      {/* Enveloppe 2 - Financière */}
                      <div className="bg-green-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Award className="w-5 h-5 text-green-600" />
                            <span className="font-semibold text-green-900">Enveloppe 2 - Offre Financière</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {env2Progress === 100 ? (
                              <CheckCircle2 className="w-5 h-5 text-green-600" />
                            ) : env2Progress > 0 ? (
                              <AlertCircle className="w-5 h-5 text-orange-600" />
                            ) : (
                              <XCircle className="w-5 h-5 text-gray-400" />
                            )}
                            <span className="text-sm font-bold text-green-900">{env2Progress}%</span>
                          </div>
                        </div>
                        <div className="w-full bg-green-200 rounded-full h-3 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-green-500 to-green-600 rounded-full transition-all duration-500"
                            style={{ width: `${env2Progress}%` }}
                          />
                        </div>
                      </div>

                      {/* Enveloppe 3 - Technique */}
                      <div className="bg-purple-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Send className="w-5 h-5 text-purple-600" />
                            <span className="font-semibold text-purple-900">Enveloppe 3 - Offre Technique</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {env3Progress === 100 ? (
                              <CheckCircle2 className="w-5 h-5 text-green-600" />
                            ) : env3Progress > 0 ? (
                              <AlertCircle className="w-5 h-5 text-orange-600" />
                            ) : (
                              <XCircle className="w-5 h-5 text-gray-400" />
                            )}
                            <span className="text-sm font-bold text-purple-900">{env3Progress}%</span>
                          </div>
                        </div>
                        <div className="w-full bg-purple-200 rounded-full h-3 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-500 to-purple-600 rounded-full transition-all duration-500"
                            style={{ width: `${env3Progress}%` }}
                          />
                        </div>
                      </div>

                      {/* Bouton pour voir les détails */}
                      <div className="pt-3 border-t border-gray-200">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectAO?.(ao);
                          }}
                          className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors duration-200"
                        >
                          Voir les détails complets
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Cautions provisoires */}
      <div className="bg-white rounded-xl border-2 border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">Cautions provisoires par AO</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Appel d'offres</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Client</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">N° Lot</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-700">Exigé</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-700">Montant</th>
              </tr>
            </thead>
            <tbody>
              {aos.map((ao) => {
                // Filtrer les lots qui ont une caution provisoire
                const lotsWithCaution = ao.lots?.filter(lot => 
                  lot.conditions_financieres?.cautionnement_provisoire?.exige
                ) || [];
                
                if (lotsWithCaution.length === 0) return null;
                
                return lotsWithCaution.map((lot, idx) => (
                  <tr 
                    key={`${ao.id}_${lot.numero_lot}_${idx}`}
                    className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => onSelectAO?.(ao)}
                  >
                    <td className="py-3 px-4">
                      <p className="font-medium text-gray-900">
                        {ao.informations_generales?.objet || 'Sans titre'}
                      </p>
                      {ao.informations_generales?.numero_ao && (
                        <p className="text-xs text-gray-500">N° {ao.informations_generales.numero_ao}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {ao.informations_generales?.client || '-'}
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {lot.numero_lot || '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {lot.conditions_financieres?.cautionnement_provisoire?.exige ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Oui
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          Non
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {lot.conditions_financieres?.cautionnement_provisoire?.montant ? (
                        <span className="font-semibold text-gray-900">
                          {lot.conditions_financieres.cautionnement_provisoire.montant.toLocaleString('fr-FR')} 
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                  </tr>
                ));
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 bg-gray-50">
                <td colSpan={4} className="py-3 px-4 text-right font-semibold text-gray-700">
                  Total des cautions provisoires :
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="font-bold text-lg text-indigo-600">
                    {(() => {
                      // On récupère tous les montants numériques, en ignorant les unités
                      let total = 0;
                      aos.forEach(ao => {
                        ao.lots?.forEach(lot => {
                          if (lot.conditions_financieres?.cautionnement_provisoire?.exige) {
                            let montant = lot.conditions_financieres?.cautionnement_provisoire?.montant;
                            if (typeof montant === 'string') {
                              // Nettoyer la chaîne pour ne garder que les chiffres et le séparateur décimal
                              montant = montant.replace(/[^\d.,]/g, '').replace(',', '.');
                              montant = parseFloat(montant);
                            }
                            if (typeof montant === 'number' && !isNaN(montant)) {
                              total += montant;
                            }
                          }
                        });
                      });
                      return total.toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' DH';
                    })()}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
