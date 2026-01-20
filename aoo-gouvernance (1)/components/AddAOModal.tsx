import React, { useState } from 'react';
import { X, Upload, FileText, File, FileSpreadsheet, Archive, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

interface AddAOModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const ACCEPTED_FILE_TYPES = {
  'application/pdf': ['.pdf'],
  'application/zip': ['.zip'],
  'application/x-zip-compressed': ['.zip'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel': ['.xls'],
  'text/csv': ['.csv'],
  'application/csv': ['.csv'],
};

const getFileIcon = (fileName: string) => {
  const ext = fileName.toLowerCase().split('.').pop();
  switch (ext) {
    case 'pdf':
      return <FileText className="w-5 h-5 text-red-500" />;
    case 'zip':
      return <Archive className="w-5 h-5 text-purple-500" />;
    case 'doc':
    case 'docx':
      return <File className="w-5 h-5 text-blue-500" />;
    case 'xls':
    case 'xlsx':
    case 'csv':
      return <FileSpreadsheet className="w-5 h-5 text-green-500" />;
    default:
      return <File className="w-5 h-5 text-gray-500" />;
  }
};

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

export const AddAOModal: React.FC<AddAOModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [publicationDate, setPublicationDate] = useState('');
  const [publicationHeure, setPublicationHeure] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [aoId, setAoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      // Filtrer les fichiers acceptés
      const validFiles = selectedFiles.filter((file: File) => {
        const isValid = Object.keys(ACCEPTED_FILE_TYPES).includes(file.type) ||
          file.name.match(/\.(pdf|zip|docx?|xlsx?|csv)$/i);
        if (!isValid) {
          setError(`Le fichier "${file.name}" n'est pas un format accepté (PDF, ZIP, DOC, DOCX, XLS, XLSX, CSV)`);
        }
        return isValid;
      });
      
      if (validFiles.length > 0) {
        setFiles(prev => [...prev, ...validFiles]);
        setError(null);
        // Message de confirmation pour upload multiple
        if (validFiles.length > 1) {
          console.log(`${validFiles.length} documents originaux ajoutés avec succès`);
        }
      }
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const checkAOStatus = async (id: string) => {
    try {
      const { aoService } = await import('../services/api');
      const ao = await aoService.getById(id);
      
      // Vérifier le statut de traitement - priorité au status technique pour la détection de fin
      const technicalStatus = (ao.status || '').toLowerCase();
      const businessStatus = ao.suivi_interne?.status_metier || 'uploaded';
      console.log('Status détecté pour', id, '- technique:', technicalStatus, 'métier:', businessStatus);
      
      if (technicalStatus === 'completed') {
        setProcessingStatus('Traitement terminé avec succès !');
        setSuccess(true);
        setTimeout(() => {
          onSuccess();
          handleClose();
        }, 2000);
        return true;
      } else if (technicalStatus === 'failed' || technicalStatus === 'timeout') {
        setProcessingStatus('Erreur lors du traitement');
        setError('Le traitement de l\'AO a échoué. Veuillez réessayer.');
        setIsProcessing(false);
        return true;
      } else if (technicalStatus === 'processing') {
        setProcessingStatus('Traitement en cours... Analyse des documents');
        return false;
      } else if (technicalStatus === 'uploaded' || !technicalStatus) {
        setProcessingStatus('En attente de traitement...');
        return false;
      }
      
      return false;
    } catch (err: any) {
      console.error('Erreur lors de la vérification du statut:', err);
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (files.length === 0) {
      setError('Veuillez sélectionner au moins un fichier');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const { aoService } = await import('../services/api');
      const result = await aoService.uploadFiles(files, publicationDate, publicationHeure);
      
      setIsUploading(false);
      setIsProcessing(true);
      setAoId(result.id);
      setProcessingStatus('Upload terminé, traitement en cours...');
      
      // Polling pour vérifier le statut
      const pollInterval = setInterval(async () => {
        const isComplete = await checkAOStatus(result.id);
        if (isComplete) {
          clearInterval(pollInterval);
        }
      }, 3000); // Vérifier toutes les 3 secondes
      
      // Timeout après 5 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        if (isProcessing) {
          setError('Le traitement prend plus de temps que prévu. Vous pouvez fermer cette fenêtre.');
          setIsProcessing(false);
        }
      }, 300000);
      
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'upload des fichiers');
      setIsUploading(false);
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    if (!isUploading && !isProcessing) {
      setFiles([]);
      setPublicationDate('');
      setPublicationHeure('');
      setError(null);
      setSuccess(false);
      setIsProcessing(false);
      setProcessingStatus('');
      setAoId(null);
      onClose();
    }
  };

  const totalSize = files.reduce((acc, file) => acc + file.size, 0);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden transform transition-all animate-in zoom-in-95 duration-200 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-blue-700 flex-shrink-0">
          <div>
            <h2 className="text-2xl font-bold text-white">Nouvel Appel d'Offres</h2>
            <p className="text-blue-100 text-sm mt-1">Importer les documents de l'AO</p>
          </div>
          <button
            onClick={handleClose}
            disabled={isUploading || isProcessing}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto flex-1">
          {/* Information sur les documents */}
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h4 className="text-sm font-semibold text-blue-900 mb-1">Documents originaux de l'Appel d'Offres</h4>
                <p className="text-xs text-blue-700">
                  Uploadez les documents officiels de l'AO (RC, cahier des charges, etc.). 
                  Ces documents seront automatiquement traités par OCR et analysés pour extraire toutes les informations nécessaires.
                </p>
              </div>
            </div>
          </div>

          {/* Date de publication */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Date de publication
              </label>
              <input
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Heure de publication
              </label>
              <input
                type="time"
                value={publicationHeure}
                onChange={(e) => setPublicationHeure(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Upload Zone */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Documents originaux <span className="text-red-500">*</span>
              <span className="text-xs font-normal text-gray-500 ml-2">(Upload multiple supporté)</span>
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-blue-400 hover:bg-blue-50/50 transition-colors">
              <input
                type="file"
                multiple
                accept=".pdf,.zip,.doc,.docx,.xls,.xlsx"
                onChange={handleFileChange}
                disabled={isUploading}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className={`cursor-pointer flex flex-col items-center ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Upload className="w-12 h-12 text-gray-400 mb-3" />
                <p className="text-gray-700 font-medium mb-1">
                  Cliquez pour sélectionner les documents originaux
                </p>
                <p className="text-gray-500 text-sm">
                  Formats acceptés : PDF, ZIP, DOC, DOCX, XLS, XLSX
                </p>
                <p className="text-blue-600 text-xs mt-2 font-medium">
                  ✓ Vous pouvez sélectionner plusieurs fichiers à la fois
                </p>
              </label>
            </div>
          </div>

          {/* Files List */}
          {files.length > 0 && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-semibold text-gray-700">
                  Documents originaux sélectionnés ({files.length})
                </h3>
                <span className="text-xs text-gray-500">
                  Total: {formatFileSize(totalSize)}
                </span>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto p-1">
                {files.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200 hover:border-blue-300 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {getFileIcon(file.name)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                        Original
                      </span>
                    </div>
                    {!isUploading && (
                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        className="ml-2 p-1.5 hover:bg-red-100 rounded-lg transition-colors text-red-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                <FileText className="w-3 h-3" />
                Ces documents seront traités par OCR et analysés automatiquement
              </p>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Processing Status */}
          {isProcessing && !success && (
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-3 mb-3">
                <Loader2 className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5 animate-spin" />
                <div className="flex-1">
                  <p className="text-sm text-blue-800 font-medium">Traitement en cours</p>
                  <p className="text-xs text-blue-600 mt-1">{processingStatus}</p>
                  {aoId && (
                    <p className="text-xs text-gray-500 mt-2 font-mono">ID: {aoId}</p>
                  )}
                </div>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2 overflow-hidden">
                <div className="bg-blue-600 h-full rounded-full animate-pulse" style={{ width: '60%' }}></div>
              </div>
              <p className="text-xs text-blue-700 mt-2">
                Cette fenêtre se fermera automatiquement une fois le traitement terminé...
              </p>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3 animate-in fade-in duration-300">
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-green-800 font-medium">
                AO créé avec succès ! Redirection en cours...
              </p>
            </div>
          )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 p-6 pt-4 border-t border-gray-200 flex-shrink-0 bg-gray-50">
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading || isProcessing}
              className="px-5 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isProcessing ? 'En traitement...' : 'Annuler'}
            </button>
            {!isProcessing && (
              <button
                type="submit"
                disabled={isUploading || files.length === 0}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Upload en cours...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Créer l'AO
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
