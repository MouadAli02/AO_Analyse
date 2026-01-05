import { useState, useRef } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import { api } from '../../api/client';

interface JsonUploaderProps {
  onDataLoaded: (data: any) => void;
  currentData: any;
  onSaveSuccess?: () => void;
}

export function JsonUploader({ onDataLoaded, currentData, onSaveSuccess }: JsonUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (file: File) => {
    if (!file.name.endsWith('.json')) {
      setUploadStatus('error');
      setErrorMessage('Veuillez sélectionner un fichier JSON valide');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const jsonData = JSON.parse(e.target?.result as string);

        const info = jsonData.informations_generales;
        const budget = info?.budget_estimatif;

        const { error } = await api.appelsOffres.create({
          title: info?.objet || 'Sans titre',
          client: info?.client || null,
          numero_ao: info?.numero_ao || null,
          date_limite_depot: info?.date_limite_depot || null,
          budget: budget?.acquisition || null,
          status: 'brouillon',
          json_data: jsonData,
          notes: ''
        });

        if (error) throw error;

        onDataLoaded(jsonData);
        setUploadStatus('success');
        setErrorMessage('');

        if (onSaveSuccess) {
          onSaveSuccess();
        }
      } catch (error) {
        setUploadStatus('error');
        setErrorMessage('Erreur lors de la sauvegarde. Vérifiez le format du fichier.');
        console.error(error);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="mb-8">
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-blue-500 bg-blue-50'
            : uploadStatus === 'success'
            ? 'border-green-500 bg-green-50'
            : uploadStatus === 'error'
            ? 'border-red-500 bg-red-50'
            : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleFileSelect}
          className="hidden"
        />
        
        <div className="flex flex-col items-center gap-4">
          {uploadStatus === 'success' ? (
            <CheckCircle className="h-12 w-12 text-green-600" />
          ) : uploadStatus === 'error' ? (
            <AlertCircle className="h-12 w-12 text-red-600" />
          ) : (
            <Upload className="h-12 w-12 text-gray-400" />
          )}
          
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              {uploadStatus === 'success'
                ? 'Fichier chargé avec succès !'
                : 'Charger un fichier JSON d\'appel d\'offres'
              }
            </h3>
            
            {uploadStatus === 'error' ? (
              <p className="text-red-600 text-sm">{errorMessage}</p>
            ) : uploadStatus === 'success' ? (
              <p className="text-green-600 text-sm">
                Les données ont été chargées et affichées ci-dessous
              </p>
            ) : (
              <div className="text-gray-600 text-sm space-y-1">
                <p>Glissez-déposez votre fichier JSON ici ou cliquez pour sélectionner</p>
                <p className="text-xs">Formats acceptés: .json</p>
              </div>
            )}
          </div>
          
          {!currentData && uploadStatus !== 'success' && (
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              <FileText className="inline h-4 w-4 mr-2" />
              Sélectionner un fichier
            </button>
          )}
        </div>
      </div>
      
      {currentData && (
        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center gap-2 text-blue-800">
            <FileText className="h-5 w-5" />
            <span className="font-medium">
              Appel d'offres chargé: {currentData.informations_generales?.client || 'Données chargées'}
            </span>
          </div>
          {currentData.informations_generales?.objet && (
            <p className="text-blue-700 text-sm mt-1">
              {currentData.informations_generales.objet}
            </p>
          )}
        </div>
      )}
    </div>
  );
}