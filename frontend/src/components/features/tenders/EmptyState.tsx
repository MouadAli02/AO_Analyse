import { FileText, Upload, Zap } from 'lucide-react';

interface EmptyStateProps {
  onLoadExample: () => void;
}

export function EmptyState({ onLoadExample }: EmptyStateProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-2xl mx-auto text-center">
        <div className="bg-white rounded-2xl shadow-lg p-12">
          <div className="flex justify-center mb-8">
            <div className="relative">
              <FileText className="h-24 w-24 text-blue-600" />
              <Upload className="h-8 w-8 text-blue-400 absolute -top-2 -right-2 bg-white rounded-full p-1" />
            </div>
          </div>
          
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            Analyseur d'Appels d'Offres
          </h1>
          
          <p className="text-lg text-gray-600 mb-8">
            Chargez votre fichier JSON d'appel d'offres pour visualiser automatiquement 
            toutes les informations structurées dans une interface professionnelle.
          </p>
          
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <div className="p-4 bg-blue-50 rounded-lg">
              <Upload className="h-8 w-8 text-blue-600 mx-auto mb-3" />
              <h3 className="font-semibold text-gray-800 mb-2">Upload JSON</h3>
              <p className="text-sm text-gray-600">
                Glissez-déposez ou sélectionnez votre fichier JSON
              </p>
            </div>
            
            <div className="p-4 bg-teal-50 rounded-lg">
              <Zap className="h-8 w-8 text-teal-600 mx-auto mb-3" />
              <h3 className="font-semibold text-gray-800 mb-2">Analyse Auto</h3>
              <p className="text-sm text-gray-600">
                Les données sont automatiquement analysées et structurées
              </p>
            </div>
            
            <div className="p-4 bg-orange-50 rounded-lg">
              <FileText className="h-8 w-8 text-orange-600 mx-auto mb-3" />
              <h3 className="font-semibold text-gray-800 mb-2">Vue Complète</h3>
              <p className="text-sm text-gray-600">
                Interface claire avec navigation par sections
              </p>
            </div>
          </div>
          
          <div className="space-y-4">
            <p className="text-gray-600">
              Vous pouvez commencer par voir un exemple avec les données CNSS :
            </p>
            
            <button
              onClick={onLoadExample}
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              <FileText className="h-5 w-5" />
              Charger l'exemple CNSS
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}