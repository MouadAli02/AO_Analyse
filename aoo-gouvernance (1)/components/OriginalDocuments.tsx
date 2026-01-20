import React, { useState, useEffect } from 'react';
import { FileText, Download, File, FileSpreadsheet, Archive, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { aoService } from '../services/api';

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
              <button
                onClick={() => handleDownload(filename)}
                disabled={downloading === filename}
                className="ml-3 p-2 hover:bg-blue-100 rounded-lg transition-colors text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                title="Télécharger"
              >
                {downloading === filename ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
              </button>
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
    </div>
  );
};
