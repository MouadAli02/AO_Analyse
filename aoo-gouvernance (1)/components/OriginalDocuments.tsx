import React, { useState, useEffect } from 'react';
import { FileText, Download, File, FileSpreadsheet, Archive, Loader2, AlertCircle, CheckCircle, Eye, X } from 'lucide-react';
import { aoService } from '../services/api';
import { CONFIG } from '../config';

interface OriginalDocumentsProps {
  aoId: string;
}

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

export const OriginalDocuments: React.FC<OriginalDocumentsProps> = ({ aoId }) => {
  const [documents, setDocuments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    loadDocuments();
  }, [aoId]);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      setError(null);
      const docs = await aoService.getOriginalDocuments(aoId);
      setDocuments(docs);
    } catch (err: any) {
      console.error('Erreur lors du chargement des documents:', err);
      setError(err.message || 'Erreur lors du chargement des documents');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (filename: string) => {
    try {
      setDownloading(filename);
      setError(null);
      
      const blob = await aoService.downloadDocument(aoId, filename);
      
      // Créer un lien de téléchargement temporaire
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      
      // Nettoyer
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Erreur lors du téléchargement:', err);
      setError(err.message || 'Erreur lors du téléchargement');
    } finally {
      setDownloading(null);
    }
  };

  const handlePreview = async (filename: string) => {
    try {
      setError(null);
      const blob = await aoService.downloadDocument(aoId, filename);
      const url = window.URL.createObjectURL(blob);
      setPreviewUrl(url);
      setPreviewFile(filename);
    } catch (err: any) {
      console.error('Erreur lors de la prévisualisation:', err);
      setError(err.message || 'Erreur lors de la prévisualisation');
    }
  };

  const closePreview = () => {
    if (previewUrl) {
      window.URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPreviewFile(null);
  };

  const canPreview = (filename: string) => {
    const ext = filename.toLowerCase().split('.').pop();
    return ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg'].includes(ext || '');
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Documents originaux
        </h3>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
          <span className="ml-2 text-gray-600">Chargement des documents...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <FileText className="w-5 h-5 text-blue-600" />
        Documents originaux
        {documents.length > 0 && (
          <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
            {documents.length}
          </span>
        )}
      </h3>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {documents.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-sm">Aucun document original disponible</p>
        </div>
      ) : (
        <div className="space-y-2">
          {documents.map((filename, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200 hover:border-blue-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {getFileIcon(filename)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {filename}
                  </p>
                  <p className="text-xs text-gray-500">
                    Document source
                  </p>
                </div>
                <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                  Original
                </span>
              </div>
              <div className="flex items-center gap-2">
                {canPreview(filename) && (
                  <button
                    onClick={() => handlePreview(filename)}
                    className="p-2 hover:bg-blue-100 rounded-lg transition-colors text-blue-600 flex items-center gap-1.5"
                    title="Visualiser"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => handleDownload(filename)}
                  disabled={downloading === filename}
                  className="p-2 hover:bg-blue-100 rounded-lg transition-colors text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                  title="Télécharger"
                >
                  {downloading === filename ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500 flex items-center gap-1">
          <CheckCircle className="w-3 h-3 text-green-600" />
          Ces documents ont été uploadés lors de la création de l'AO et traités par OCR
        </p>
      </div>

      {/* Modal de prévisualisation */}
      {previewFile && previewUrl && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex justify-between items-center p-4 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-blue-700">
              <div className="flex items-center gap-3">
                {getFileIcon(previewFile)}
                <div>
                  <h3 className="font-bold text-white">{previewFile}</h3>
                  <p className="text-blue-100 text-xs">Prévisualisation du document</p>
                </div>
              </div>
              <button
                onClick={closePreview}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto bg-gray-100 p-4">
              {previewFile.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewUrl}
                  className="w-full h-full min-h-[600px] bg-white rounded-lg shadow"
                  title={previewFile}
                />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <img
                    src={previewUrl}
                    alt={previewFile}
                    className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
                  />
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <p className="text-sm text-gray-600">
                Utilisez les contrôles du navigateur pour zoomer ou naviguer
              </p>
              <button
                onClick={() => handleDownload(previewFile)}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Télécharger
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
