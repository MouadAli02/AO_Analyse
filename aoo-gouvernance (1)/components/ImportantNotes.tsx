import React, { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Info, AlertTriangle } from 'lucide-react';

export const ImportantNotes: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true);

  const notesCategories = [
    {
      icon: '📄',
      title: 'Objet de l\'appel d\'offres',
      color: 'blue',
      notes: [
        "L'objet de l'appel d'offres doit être claire et bien défini.",
        "Toute offre non conforme à l'objet sera rejetée."
      ]
    },
    {
      icon: '💰',
      title: 'Caution provisoire',
      color: 'green',
      notes: [
        "La caution provisoire est exigée pour la validité de l'offre et doit être conforme au montant fixé.",
        "Toute offre non accompagnée d'une caution provisoire conforme sera rejetée."
      ]
    },
    {
      icon: '🗂️',
      title: 'Dossier administratif',
      color: 'purple',
      notes: [
        "Le dossier administratif doit être complet et conforme aux exigences du RC.",
        "Toute pièce manquante ou non conforme entraîne le rejet de l'offre."
      ]
    },
    {
      icon: '💼',
      title: 'Capacités et références',
      color: 'indigo',
      notes: [
        "L'attestation de référence doit préciser l'objet, la période d'exécution, le montant, la qualité et le nom du signataire de l'attestation, ainsi que l'appréciation sur l'exécution des prestations.",
        "L'attestation de référence doit être similaire à l'objet du marché. Le nombre minimal d’attestations exigé doit être respecté."
      ]
    },
    {
      icon: '📊',
      title: 'Offre technique',
      color: 'cyan',
      notes: [
        "L'offre technique doit répondre strictement aux prescriptions du CPS et du RC.",
        "Toute insuffisance technique entraîne l'élimination de l'offre."
      ]
    },
    {
      icon: '🧮',
      title: 'Offre financière',
      color: 'emerald',
      notes: [
        "L'offre financière doit être établie en dirhams marocains et dûment signée.",
        "Toute discordance de prix entraîne l'application des règles de correction prévues par le RC."
      ]
    },
    {
      icon: '⏳',
      title: 'Délai d\'exécution',
      color: 'amber',
      notes: [
        "Le délai d'exécution proposé ne doit pas dépasser le délai fixé dans le CPS.",
        "Le non-respect du délai contractuel donne lieu à des pénalités."
      ]
    },
    {
      icon: '📅',
      title: 'Dépôt et ouverture des plis',
      color: 'rose',
      notes: [
        "Le dossier d'appel d'offres doit être déposé avant la date et l'heure limites fixées.",
        "Tout dossier d'appel d'offres parvenu hors délai sera refusé par le portail des marchés publics."
      ]
    },
    {
      icon: '🏦',
      title: 'Caution définitive',
      color: 'teal',
      notes: [
        "Le titulaire est tenu de constituer la caution définitive dans le délai réglementaire.",
        "À défaut, le marché peut être résilié à ses torts."
      ]
    },
    {
      icon: '✍️',
      title: 'Signature et engagement',
      color: 'violet',
      notes: [
        "Les documents doivent être signés par une personne juridiquement habilitée.",
        "Toute fausse déclaration entraîne l'exclusion du soumissionnaire et des poursuites judiciaires."
      ]
    },
    {
      icon: '⚠️',
      title: 'Dispositions générales',
      color: 'red',
      notes: [
        "Le maître d'ouvrage se réserve le droit de ne pas donner suite à l'appel d'offres avec obligation d'en publier le motif.",
        "Le soumissionnaire est réputé avoir pris connaissance de toutes les clauses du décret des marchés publics."
      ]
    }
  ];

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; border: string; text: string; hover: string }> = {
      blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', hover: 'hover:border-blue-300' },
      green: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', hover: 'hover:border-green-300' },
      purple: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700', hover: 'hover:border-purple-300' },
      indigo: { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-700', hover: 'hover:border-indigo-300' },
      cyan: { bg: 'bg-cyan-50', border: 'border-cyan-200', text: 'text-cyan-700', hover: 'hover:border-cyan-300' },
      emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', hover: 'hover:border-emerald-300' },
      amber: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', hover: 'hover:border-amber-300' },
      rose: { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700', hover: 'hover:border-rose-300' },
      teal: { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-700', hover: 'hover:border-teal-300' },
      violet: { bg: 'bg-violet-50', border: 'border-violet-200', text: 'text-violet-700', hover: 'hover:border-violet-300' },
      red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', hover: 'hover:border-red-300' }
    };
    return colors[color] || colors.blue;
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border-2 border-orange-200 overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-6 py-5 flex items-center justify-between bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 transition-all"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center ring-2 ring-white/30">
            <AlertTriangle className="w-6 h-6 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              (NB)Notes Importantes :
              <span className="text-xl font-bold text-white flex items-center gap-2">
                <strong>{notesCategories.length}</strong> points à surveiller
              </span>
            </h3>
            <p className="text-sm text-orange-50 mt-0.5">
              Points critiques à respecter pour la conformité de l'offre
            </p>
          </div>
        </div>
        <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
          {isOpen ? (
            <ChevronUp className="w-6 h-6 text-white" />
          ) : (
            <ChevronDown className="w-6 h-6 text-white" />
          )}
        </div>
      </button>

      {/* Content */}
      {isOpen && (
        <div className="p-6 bg-gradient-to-br from-orange-50/50 to-red-50/50">
          {/* Avertissement général */}
          <div className="bg-gradient-to-r from-orange-100 to-red-100 border-l-4 border-orange-600 p-5 rounded-r-xl shadow-sm mb-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-orange-600 rounded-full flex items-center justify-center shrink-0">
                <Info className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-orange-900 mb-1 text-base">⚠️ Attention Importante</h4>
                <p className="text-sm text-orange-800 leading-relaxed">
                  Le <strong>non-respect de ces dispositions</strong> peut entraîner le <strong className="underline">rejet automatique</strong> de votre offre. 
                  Veuillez lire attentivement chaque point avant de soumettre votre dossier.
                </p>
              </div>
            </div>
          </div>

          {/* Catégories de notes */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {notesCategories.map((category, idx) => {
              const colorClasses = getColorClasses(category.color);
              return (
                <div 
                  key={idx}
                  className={`border-2 ${colorClasses.border} ${colorClasses.bg} rounded-xl p-4 ${colorClasses.hover} transition-all hover:shadow-md group`}
                >
                  <div className="flex items-center gap-3 mb-3 pb-3 border-b ${colorClasses.border}">
                    <span className="text-3xl filter drop-shadow-sm">{category.icon}</span>
                    <h4 className={`font-bold ${colorClasses.text} text-base leading-tight flex-1`}>
                      {category.title}
                    </h4>
                  </div>
                  <ul className="space-y-2.5">
                    {category.notes.map((note, noteIdx) => (
                      <li key={noteIdx} className="flex items-start gap-2.5 text-xs text-gray-700 leading-relaxed">
                        <span className="text-orange-600 font-extrabold shrink-0 mt-0.5 text-sm">•</span>
                        <span>
                          <strong className="text-orange-600">NB :</strong> {note}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Footer informatif */}
          <div className="mt-6 pt-5 border-t-2 border-orange-200">
            <div className="flex items-center justify-center gap-3 text-xs text-gray-600">
              <AlertCircle className="w-4 h-4 text-orange-500" />
              <p className="text-center italic max-w-3xl">
                Ces notes sont fournies à titre indicatif et ne remplacent pas la lecture complète du dossier d'appel d'offres.
                <strong className="text-orange-700"> Consultez les documents officiels (RC, CPS) pour plus de détails.</strong>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
