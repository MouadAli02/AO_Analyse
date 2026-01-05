import { Target, X, AlertTriangle, Scale, CheckCircle, XCircle } from 'lucide-react';

interface CriteriaSectionProps {
  data: any;
}

export function CriteriaSection({ data }: CriteriaSectionProps) {
  const criteres = data?.criteres_jugement;
  const clausesEliminatoires = data?.clauses_eliminatoires || [];

  return (
    <div className="space-y-6">
      {/* Critères de jugement */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Scale className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-lg font-bold text-white">Critères de Jugement</h3>
          </div>
        </div>
        
        <div className="p-6">
          {criteres?.type && (
            <div className="mb-4">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-100 text-emerald-800 text-sm font-semibold rounded-lg">
                <Target className="h-4 w-4" />
                {criteres.type}
              </span>
            </div>
          )}

          {criteres?.criteres?.length > 0 ? (
            <div className="space-y-3">
              {criteres.criteres.map((critere: any, index: number) => {
                // Handle both string and object formats
                const critereNom = typeof critere === 'string' ? critere : critere.nom;
                const criterePonderation = typeof critere === 'string' ? null : critere.ponderation;
                const sousCriteres = typeof critere === 'string' ? null : critere.sous_criteres;

                return (
                  <div key={index} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-800">{critereNom}</h4>
                      {criterePonderation && (
                        <span className="text-lg font-bold text-emerald-600">{criterePonderation}</span>
                      )}
                    </div>

                    {sousCriteres?.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {sousCriteres.map((sousCritere: any, sousIndex: number) => (
                          <div key={sousIndex} className="flex items-center justify-between py-2 px-3 bg-white rounded border border-gray-100">
                            <div className="flex items-center gap-2">
                              <CheckCircle className="h-4 w-4 text-emerald-500" />
                              <span className="text-sm text-gray-700">{typeof sousCritere === 'string' ? sousCritere : sousCritere.nom}</span>
                            </div>
                            {typeof sousCritere !== 'string' && sousCritere.ponderation && (
                              <span className="text-sm font-semibold text-emerald-600">{sousCritere.ponderation}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">Aucun critère de jugement spécifié</p>
          )}
        </div>
      </div>

      {/* Clauses éliminatoires */}
      {clausesEliminatoires.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-red-500 to-rose-500 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <XCircle className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg font-bold text-white">Clauses Éliminatoires</h3>
            </div>
          </div>
          
          <div className="p-6">
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                <p className="text-sm text-red-800">
                  Le non-respect de l'une de ces conditions entraîne l'élimination automatique.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {clausesEliminatoires.map((clause: string, index: number) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-lg">
                  <X className="h-4 w-4 text-red-600 mt-0.5" />
                  <p className="text-sm text-gray-800">{clause}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}