import { useState, useEffect } from 'react';
import { FileText, Download, Eye, Loader2, File, FileType, X } from 'lucide-react';
import { api } from '../../../api/client';

interface OriginalDocumentsSectionProps {
  aoId: string;
}

interface OriginalDocument {
  name: string;
  size: number;
  url: string;
}

export function OriginalDocumentsSection({ aoId }: OriginalDocumentsSectionProps) {
  const [documents, setDocuments] = useState<OriginalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<OriginalDocument | null>(null);

  useEffect(() => {
    loadOriginalDocuments();
  }, [aoId]);

  const loadOriginalDocuments = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await api.appelsOffres.getOriginalDocuments(aoId);
      
      if (fetchError) {
        setError(fetchError.message);
        return;
      }
      
      if (data) {
        setDocuments(data);
      }
    } catch (err: any) {
      setError(err?.message || 'Erreur lors du chargement des documents');
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (name: string) => {
    if (name.toLowerCase().endsWith('.pdf')) {
      return <FileType className="h-6 w-6 text-red-500" />;
    }
    return <File className="h-6 w-6 text-gray-500" />;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <FileText className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Documents Originaux</h3>
              <p className="text-sm text-white/80">Fichiers PDF uploadés lors de la création de l'AO</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {documents.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Aucun document original trouvé</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {documents.map((doc, index) => (
                <div
                  key={index}
                  className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200 hover:shadow-md transition-shadow group"
                >
                  <div className="flex-shrink-0">
                    {getFileIcon(doc.name)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-gray-800 truncate">{doc.name}</h4>
                    <p className="text-sm text-gray-500">{formatFileSize(doc.size)}</p>
                  </div>

                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setPreviewFile(doc)}
                      className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                      title="Prévisualiser"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                    <a
                      href={doc.url}
                      download={doc.name}
                      className="p-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                      title="Télécharger"
                    >
                      <Download className="h-5 w-5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal de prévisualisation */}
      {previewFile && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-3">
                {getFileIcon(previewFile.name)}
                <div>
                  <h3 className="font-semibold text-gray-800">{previewFile.name}</h3>
                  <p className="text-sm text-gray-500">{formatFileSize(previewFile.size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.name}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Télécharger
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                  title="Fermer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-gray-100 overflow-auto max-h-[75vh]">
              {previewFile.name.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={`${previewFile.url}#view=FitH`}
                  className="w-full h-[70vh] rounded-lg bg-white shadow-inner"
                  title={previewFile.name}
                />
              ) : (
                <div className="text-center py-12">
                  <File className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 mb-4">Aperçu non disponible pour ce type de fichier</p>
                  <a
                    href={previewFile.url}
                    download={previewFile.name}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    <Download className="h-4 w-4" />
                    Télécharger le fichier
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
