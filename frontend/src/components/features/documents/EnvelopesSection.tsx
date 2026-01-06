import { useState, useRef, useEffect } from 'react';
import { 
  ChevronDown, 
  ChevronRight, 
  FileText, 
  Package, 
  Upload, 
  X, 
  Eye, 
  AlertCircle,
  Download,
  Trash2,
  File,
  FileImage,
  FileType,
  CheckSquare,
  Square,
  Archive,
  Loader2,
  Plus,
  Edit3,
  Save,
  XCircle
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { api } from '../../../api/client';

interface EnvelopesSectionProps {
  data: any;
  aoId?: string;  // ID de l'appel d'offres pour les API
  onDataUpdate?: (newData: any) => void;
}

interface DocumentFile {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  uploadedAt: Date;
}

interface DocumentState {
  checked: boolean;
  files: DocumentFile[];
}

interface DocumentRequisItem {
  nom: string;
  description?: string;
  obligatoire?: boolean;
  observations?: string;
  type?: string;
}

export function EnvelopesSection({ data, aoId, onDataUpdate }: EnvelopesSectionProps) {
  const [expandedEnvelopes, setExpandedEnvelopes] = useState<Record<string, boolean>>({
    env1: true,
    env1_admin: true,
    env1_tech: false,
    env2: false,
    env3: false,
    env3_methodo: true,
    env3_equipe: false
  });

  const [documents, setDocuments] = useState<Record<string, DocumentState>>({});
  const [previewFile, setPreviewFile] = useState<DocumentFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadDoc, setActiveUploadDoc] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<string | null>(null);
  
  // États pour l'édition et l'ajout de documents
  const [editingDoc, setEditingDoc] = useState<{ envelopeId: string; index: number } | null>(null);
  const [editForm, setEditForm] = useState<DocumentRequisItem>({ nom: '', obligatoire: true });
  const [addingToSection, setAddingToSection] = useState<string | null>(null);
  const [addForm, setAddForm] = useState<DocumentRequisItem>({ nom: '', obligatoire: true });
  
  // État local pour les données modifiées
  const [localData, setLocalData] = useState<any>(data);

  // Charger les fichiers uploadés depuis le backend
  useEffect(() => {
    if (aoId) {
      loadUploadedFiles();
    }
  }, [aoId]);

  const loadUploadedFiles = async () => {
    if (!aoId) return;
    
    try {
      const { data: result, error } = await api.documents.getUploadedFiles(aoId);
      if (error) {
        console.error('Erreur chargement fichiers:', error);
        return;
      }
      
      if (result?.files) {
        // Organiser les fichiers par document
        const newDocuments: Record<string, DocumentState> = {};
        
        for (const file of result.files) {
          const key = `${file.sectionId}_${file.documentIndex || 0}`;
          if (!newDocuments[key]) {
            newDocuments[key] = { checked: false, files: [] };
          }
          newDocuments[key].files.push({
            id: file.id,
            name: file.name,
            size: file.size,
            type: file.type,
            url: file.url,
            uploadedAt: new Date(file.uploadedAt)
          });
          newDocuments[key].checked = true;
        }
        
        setDocuments(prev => ({ ...prev, ...newDocuments }));
      }
    } catch (err) {
      console.error('Erreur chargement fichiers:', err);
    }
  };

  // Sync localData when data prop changes
  if (data !== localData && !editingDoc && !addingToSection) {
    setLocalData(data);
  }

  const env1 = localData?.enveloppe_1;
  const env2 = localData?.enveloppe_2;
  const env3 = localData?.enveloppe_3;

  const toggleEnvelope = (key: string) => {
    setExpandedEnvelopes(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getDocKey = (envelopeId: string, docIndex: number) => `${envelopeId}_${docIndex}`;

  // Fonction pour obtenir le chemin des documents selon la section
  const getDocumentsPath = (sectionId: string): string[] => {
    const paths: Record<string, string[]> = {
      'env1_admin': ['enveloppe_1', 'dossier_administratif', 'documents_requis'],
      'env1_tech': ['enveloppe_1', 'dossier_technique_qualification_env1', 'documents_requis'],
      'env2': ['enveloppe_2', 'offre_financiere', 'documents_requis'],
      'env3_methodo': ['enveloppe_3', 'offre_technique', 'documents_requis'],
      'env3_equipe': ['enveloppe_3', 'equipe_projet', 'documents_equipe'],
    };
    return paths[sectionId] || [];
  };

  // Fonction pour obtenir les documents d'une section
  const getDocumentsFromSection = (sectionId: string): any[] => {
    const path = getDocumentsPath(sectionId);
    let current: any = localData;
    for (const key of path) {
      if (!current || !current[key]) return [];
      current = current[key];
    }
    return Array.isArray(current) ? current : [];
  };

  // Fonction pour mettre à jour les documents d'une section
  const updateDocumentsInSection = (sectionId: string, newDocs: any[]) => {
    const path = getDocumentsPath(sectionId);
    if (path.length === 0) return;

    const newData = JSON.parse(JSON.stringify(localData));
    let current = newData;
    
    for (let i = 0; i < path.length - 1; i++) {
      if (!current[path[i]]) {
        current[path[i]] = {};
      }
      current = current[path[i]];
    }
    
    current[path[path.length - 1]] = newDocs;
    setLocalData(newData);
    
    if (onDataUpdate) {
      onDataUpdate(newData);
    }
  };

  // Ajouter un nouveau document
  const handleAddDocument = async (sectionId: string) => {
    if (!addForm.nom.trim()) return;
    
    const currentDocs = getDocumentsFromSection(sectionId);
    // Convertir au format JSON (document/exigence/eliminatoire) pour la cohérence
    const newDoc = {
      document: addForm.nom.trim(),
      exigence: addForm.description?.trim() || undefined,
      eliminatoire: addForm.obligatoire ?? true,
    };
    
    // Sauvegarder dans le backend si aoId est disponible
    if (aoId) {
      const { data, error } = await api.documents.addDocumentRequis(
        aoId,
        sectionId,
        {
          document: newDoc.document,
          exigence: newDoc.exigence,
          eliminatoire: newDoc.eliminatoire
        }
      );
      
      if (error) {
        alert(`Erreur lors de l'ajout: ${error.message}`);
        return;
      }
    }
    
    updateDocumentsInSection(sectionId, [...currentDocs, newDoc]);
    setAddForm({ nom: '', obligatoire: true });
    setAddingToSection(null);
  };

  // Modifier un document existant
  const handleEditDocument = (sectionId: string, index: number) => {
    const currentDocs = getDocumentsFromSection(sectionId);
    const doc = currentDocs[index];
    
    if (typeof doc === 'string') {
      setEditForm({ nom: doc, obligatoire: true });
    } else {
      // Support des deux formats : ancien (description/obligatoire) et nouveau (exigence/eliminatoire)
      const docName = (doc as any).document || (doc as any).nom || '';
      const docExigence = (doc as any).exigence || (doc as any).description || '';
      const docEliminatoire = (doc as any).eliminatoire ?? (doc as any).obligatoire ?? true;
      
      setEditForm({
        nom: docName,
        description: docExigence,
        obligatoire: docEliminatoire,
      });
    }
    setEditingDoc({ envelopeId: sectionId, index });
  };

  // Sauvegarder les modifications d'un document
  const handleSaveEdit = async () => {
    if (!editingDoc || !editForm.nom.trim()) return;
    
    const currentDocs = getDocumentsFromSection(editingDoc.envelopeId);
    const updatedDocs = [...currentDocs];
    
    // Convertir au format JSON (document/exigence/eliminatoire) pour la cohérence
    const updatedDoc = {
      document: editForm.nom.trim(),
      exigence: editForm.description?.trim() || undefined,
      eliminatoire: editForm.obligatoire ?? true,
      // Préserver les champs existants
      reference: typeof updatedDocs[editingDoc.index] !== 'string' 
        ? (updatedDocs[editingDoc.index] as any).reference 
        : undefined
    };
    
    updatedDocs[editingDoc.index] = updatedDoc;
    
    // Sauvegarder dans le backend si aoId est disponible
    if (aoId) {
      const { data, error } = await api.documents.updateDocumentRequis(
        aoId,
        editingDoc.envelopeId,
        editingDoc.index,
        {
          document: updatedDoc.document,
          exigence: updatedDoc.exigence,
          eliminatoire: updatedDoc.eliminatoire
        }
      );
      
      if (error) {
        alert(`Erreur lors de la modification: ${error.message}`);
        return;
      }
    }
    
    updateDocumentsInSection(editingDoc.envelopeId, updatedDocs);
    setEditingDoc(null);
    setEditForm({ nom: '', obligatoire: true });
  };

  // Supprimer un document
  const handleDeleteDocument = async (sectionId: string, index: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce document requis ?')) return;
    
    // Supprimer dans le backend si aoId est disponible
    if (aoId) {
      const { error } = await api.documents.deleteDocumentRequis(aoId, sectionId, index);
      
      if (error) {
        alert(`Erreur lors de la suppression: ${error.message}`);
        return;
      }
    }
    
    const currentDocs = getDocumentsFromSection(sectionId);
    const updatedDocs = currentDocs.filter((_, i) => i !== index);
    updateDocumentsInSection(sectionId, updatedDocs);
    
    // Nettoyer les fichiers associés
    const docKey = getDocKey(sectionId, index);
    setDocuments(prev => {
      const newDocs = { ...prev };
      delete newDocs[docKey];
      return newDocs;
    });
  };

  const handleCheckDocument = (docKey: string) => {
    setDocuments(prev => ({
      ...prev,
      [docKey]: {
        ...prev[docKey],
        checked: !prev[docKey]?.checked,
        files: prev[docKey]?.files || []
      }
    }));
  };

  const handleUploadClick = (docKey: string) => {
    setActiveUploadDoc(docKey);
    fileInputRef.current?.click();
  };

  // Extraire enveloppe et section depuis docKey (format: sectionId_docIndex)
  const parseDocKey = (docKey: string) => {
    const parts = docKey.split('_');
    const docIndex = parseInt(parts.pop() || '0', 10);
    const sectionId = parts.join('_');
    
    // Déterminer l'enveloppe
    let enveloppe = 'env1';
    if (sectionId.startsWith('env2')) enveloppe = 'env2';
    else if (sectionId.startsWith('env3')) enveloppe = 'env3';
    
    return { enveloppe, sectionId, docIndex };
  };

  const processFiles = async (files: FileList, docKey: string) => {
    // Mode avec backend (si aoId présent)
    if (aoId) {
      const { enveloppe, sectionId, docIndex } = parseDocKey(docKey);
      setIsUploading(docKey);
      
      for (const file of Array.from(files)) {
        try {
          const { data: result, error } = await api.documents.uploadFile(
            aoId,
            file,
            enveloppe,
            sectionId,
            docIndex
          );
          
          if (error) {
            console.error('Erreur upload:', error);
            alert(`Erreur: ${error.message}`);
            continue;
          }
          
          if (result) {
            const newFile: DocumentFile = {
              id: result.id,
              name: result.name,
              size: result.size,
              type: result.type,
              url: result.url,
              uploadedAt: new Date(result.uploadedAt)
            };
            
            setDocuments(prev => ({
              ...prev,
              [docKey]: {
                checked: true,
                files: [...(prev[docKey]?.files || []), newFile]
              }
            }));
          }
        } catch (err) {
          console.error('Erreur upload:', err);
        }
      }
      
      setIsUploading(null);
    } else {
      // Mode local (sans backend)
      const newFiles: DocumentFile[] = Array.from(files).map(file => ({
        id: Math.random().toString(36).substr(2, 9),
        name: file.name,
        size: file.size,
        type: file.type,
        url: URL.createObjectURL(file),
        uploadedAt: new Date()
      }));

      setDocuments(prev => ({
        ...prev,
        [docKey]: {
          checked: true,
          files: [...(prev[docKey]?.files || []), ...newFiles]
        }
      }));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !activeUploadDoc) return;
    processFiles(files, activeUploadDoc);
    setActiveUploadDoc(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent, docKey: string) => {
    e.preventDefault();
    setDragOver(null);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processFiles(files, docKey);
    }
  };

  const handleDragOver = (e: React.DragEvent, docKey: string) => {
    e.preventDefault();
    setDragOver(docKey);
  };

  const handleDragLeave = () => {
    setDragOver(null);
  };

  const handleRemoveFile = async (docKey: string, fileId: string) => {
    // Supprimer du backend si aoId présent
    if (aoId) {
      const { sectionId, docIndex } = parseDocKey(docKey);
      try {
        const { error } = await api.documents.deleteFile(aoId, fileId, sectionId, docIndex);
        if (error) {
          console.error('Erreur suppression:', error);
          alert(`Erreur: ${error.message}`);
          return;
        }
      } catch (err) {
        console.error('Erreur suppression:', err);
        return;
      }
    }
    
    // Supprimer de l'état local
    setDocuments(prev => ({
      ...prev,
      [docKey]: {
        ...prev[docKey],
        files: prev[docKey]?.files.filter(f => f.id !== fileId) || []
      }
    }));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (type: string) => {
    if (type.includes('pdf')) return <FileType className="h-5 w-5 text-red-500" />;
    if (type.includes('image')) return <FileImage className="h-5 w-5 text-blue-500" />;
    return <File className="h-5 w-5 text-gray-500" />;
  };

  // Récupérer tous les fichiers d'une enveloppe
  const getEnvelopeFiles = (envelopeIds: string[]): DocumentFile[] => {
    const allFiles: DocumentFile[] = [];
    envelopeIds.forEach(id => {
      Object.keys(documents).forEach(key => {
        if (key.startsWith(id)) {
          const docState = documents[key];
          if (docState?.files) {
            allFiles.push(...docState.files);
          }
        }
      });
    });
    return allFiles;
  };

  // Exporter une enveloppe en ZIP
  const exportEnvelopeToZip = async (envelopeName: string, envelopeIds: string[]) => {
    const files = getEnvelopeFiles(envelopeIds);
    
    if (files.length === 0) {
      alert('Aucun fichier à exporter dans cette enveloppe');
      return;
    }

    setIsExporting(envelopeName);
    
    try {
      const zip = new JSZip();
      
      // Ajouter chaque fichier au ZIP
      for (const file of files) {
        const response = await fetch(file.url);
        const blob = await response.blob();
        zip.file(file.name, blob);
      }
      
      // Générer et télécharger le ZIP
      const content = await zip.generateAsync({ type: 'blob' });
      const sanitizedName = envelopeName.replace(/[^a-zA-Z0-9]/g, '_');
      saveAs(content, `${sanitizedName}.zip`);
    } catch (error) {
      console.error('Erreur lors de l\'export ZIP:', error);
      alert('Erreur lors de la création du fichier ZIP');
    } finally {
      setIsExporting(null);
    }
  };

  const getCompletionStats = (envelopeId: string, docs: any[]) => {
    if (!docs) return { checked: 0, total: 0, percentage: 0 };
    const total = docs.length;
    const checked = docs.filter((_, idx) => documents[getDocKey(envelopeId, idx)]?.checked).length;
    return { checked, total, percentage: total > 0 ? Math.round((checked / total) * 100) : 0 };
  };

  const renderDocumentItem = (doc: any, envelopeId: string, index: number, color: string) => {
    const docKey = getDocKey(envelopeId, index);
    const docState = documents[docKey] || { checked: false, files: [] };
    const isChecked = docState.checked;
    const isDraggedOver = dragOver === docKey;
    const isEditing = editingDoc?.envelopeId === envelopeId && editingDoc?.index === index;

    // Handle both string and object document formats
    // JSON uses "document" field, frontend uses "nom"
    const docName = typeof doc === 'string' ? doc : (doc.document || doc.nom);
    const docDescription = typeof doc === 'string' ? null : (doc.exigence || doc.description);
    const docObligatoire = typeof doc === 'string' ? true : (doc.eliminatoire === true);
    const docObservations = typeof doc === 'string' ? null : doc.observations;
    const docReference = typeof doc === 'string' ? null : doc.reference;

    const colorClasses: Record<string, string> = {
      blue: 'border-blue-300 bg-blue-50',
      purple: 'border-purple-300 bg-purple-50',
      emerald: 'border-emerald-300 bg-emerald-50',
      amber: 'border-amber-300 bg-amber-50',
      orange: 'border-orange-300 bg-orange-50'
    };

    // Mode édition
    if (isEditing) {
      return (
        <div key={index} className="rounded-lg border-2 border-blue-400 bg-blue-50 p-4">
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nom du document *</label>
              <input
                type="text"
                value={editForm.nom}
                onChange={(e) => setEditForm({ ...editForm, nom: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Nom du document requis"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Exigence</label>
              <textarea
                value={editForm.description || ''}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Exigence optionnelle"
                rows={2}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`edit-obligatoire-${docKey}`}
                checked={editForm.obligatoire ?? true}
                onChange={(e) => setEditForm({ ...editForm, obligatoire: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <label htmlFor={`edit-obligatoire-${docKey}`} className="text-sm text-gray-700">Document obligatoire</label>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={handleSaveEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="h-4 w-4" />
                Enregistrer
              </button>
              <button
                onClick={() => { setEditingDoc(null); setEditForm({ nom: '', obligatoire: true }); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
              >
                <XCircle className="h-4 w-4" />
                Annuler
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={index}
        className={`
          rounded-lg border-2 transition-all duration-200 group
          ${isChecked 
            ? 'bg-emerald-50 border-emerald-200' 
            : isDraggedOver 
              ? colorClasses[color] || 'border-gray-300 bg-gray-50'
              : 'bg-white border-gray-200 hover:border-gray-300'
          }
        `}
        onDrop={(e) => handleDrop(e, docKey)}
        onDragOver={(e) => handleDragOver(e, docKey)}
        onDragLeave={handleDragLeave}
      >
        <div className="p-4">
          <div className="flex items-start gap-3">
            {/* Checkbox */}
            <button
              onClick={() => handleCheckDocument(docKey)}
              className="flex-shrink-0 mt-0.5 focus:outline-none"
            >
              {isChecked ? (
                <CheckSquare className="h-5 w-5 text-emerald-600" />
              ) : (
                <Square className="h-5 w-5 text-gray-400 hover:text-gray-600" />
              )}
            </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className={`font-semibold ${isChecked ? 'text-emerald-800' : 'text-gray-800'}`}>
                          {docName}
                        </h4>
                        {docObligatoire && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs font-semibold rounded-full">
                            <AlertCircle className="h-3 w-3" />
                            Éliminatoire
                          </span>
                        )}
                        {!docObligatoire && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-medium rounded-full">
                            Optionnel
                          </span>
                        )}
                        {isChecked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-full">
                            Complété
                          </span>
                        )}
                      </div>
                      {docDescription && (
                        <p className="text-sm text-gray-600 mt-1">{docDescription}</p>
                      )}
                      {docObservations && (
                        <p className="text-xs text-gray-500 mt-1 italic">{docObservations}</p>
                      )}
                      {docReference && (
                        <p className="text-xs text-gray-500 mt-1">
                          <span className="font-medium">Référence:</span> {docReference}
                        </p>
                      )}
                    </div>
                    
                    {/* Boutons d'action */}
                    <div className="flex items-center gap-1">
                      {/* Boutons édition/suppression - visibles au hover */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleEditDocument(envelopeId, index)}
                          className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-md transition-colors"
                          title="Modifier"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteDocument(envelopeId, index)}
                          className="p-1.5 text-red-600 hover:bg-red-100 rounded-md transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      
                      <button
                        onClick={() => handleUploadClick(docKey)}
                        className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 hover:border-gray-400 transition-colors"
                      >
                        <Upload className="h-4 w-4" />
                        Importer
                      </button>
                    </div>
              </div>

              {/* Zone de drop */}
              {isDraggedOver && (
                <div className="mt-3 p-4 border-2 border-dashed border-blue-400 bg-blue-50 rounded-lg text-center animate-pulse">
                  <Upload className="h-6 w-6 text-blue-500 mx-auto mb-1" />
                  <p className="text-sm text-blue-600 font-medium">Déposez vos fichiers ici</p>
                </div>
              )}

              {/* Fichiers importés */}
              {docState.files.length > 0 && (
                <div className="mt-3 space-y-2">
                  {docState.files.map(file => (
                    <div 
                      key={file.id} 
                      className="flex items-center gap-3 p-2.5 bg-white rounded-lg border border-gray-200 group hover:shadow-sm transition-shadow"
                    >
                      {getFileIcon(file.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setPreviewFile(file)}
                          className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-md transition-colors"
                          title="Visualiser"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <a
                          href={file.url}
                          download={file.name}
                          className="p-1.5 text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
                          title="Télécharger"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <button
                          onClick={() => handleRemoveFile(docKey, file.id)}
                          className="p-1.5 text-red-600 hover:bg-red-100 rounded-md transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSubSection = (
    id: string,
    title: string,
    color: string,
    docs: any[],
    description?: string
  ) => {
    const isExpanded = expandedEnvelopes[id];
    const stats = getCompletionStats(id, docs || []);

    const colorConfig: Record<string, { bg: string; border: string; text: string; icon: string }> = {
      blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', icon: 'text-blue-600' },
      purple: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700', icon: 'text-purple-600' },
      amber: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', icon: 'text-amber-600' },
      orange: { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', icon: 'text-orange-600' },
    };

    const config = colorConfig[color] || colorConfig.blue;

    return (
      <div className={`rounded-lg border ${config.border} overflow-hidden`}>
        <div
          onClick={() => toggleEnvelope(id)}
          className={`w-full ${config.bg} px-4 py-3 flex items-center justify-between transition-all hover:opacity-90 cursor-pointer`}
        >
          <div className="flex items-center gap-3">
            <FileText className={`h-5 w-5 ${config.icon}`} />
            <div className="text-left">
              <h4 className={`font-semibold ${config.text}`}>{title}</h4>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-sm font-medium ${config.text}`}>
              {stats.checked}/{stats.total} documents
            </span>
            <div className={`p-1 rounded ${config.bg}`}>
              {isExpanded ? (
                <ChevronDown className={`h-4 w-4 ${config.icon}`} />
              ) : (
                <ChevronRight className={`h-4 w-4 ${config.icon}`} />
              )}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="p-4 bg-white border-t ${config.border}">
            {description && (
              <div className="mb-3 p-2 bg-gray-50 rounded border border-gray-200">
                <p className="text-sm text-gray-600">{description}</p>
              </div>
            )}
            
            <div className="space-y-3">
              {docs?.map((doc, idx) => renderDocumentItem(doc, id, idx, color))}
              {(!docs || docs.length === 0) && !addingToSection && (
                <div className="text-center py-6">
                  <FileText className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">Aucun document requis</p>
                </div>
              )}
              
              {/* Formulaire d'ajout */}
              {addingToSection === id && (
                <div className="rounded-lg border-2 border-dashed border-green-400 bg-green-50 p-4">
                  <h5 className="font-semibold text-green-800 mb-3 flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Ajouter un document requis
                  </h5>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Nom du document *</label>
                      <input
                        type="text"
                        value={addForm.nom}
                        onChange={(e) => setAddForm({ ...addForm, nom: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Ex: Attestation fiscale"
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Exigence</label>
                      <textarea
                        value={addForm.description || ''}
                        onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Exigence optionnelle"
                        rows={2}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`add-obligatoire-${id}`}
                        checked={addForm.obligatoire ?? true}
                        onChange={(e) => setAddForm({ ...addForm, obligatoire: e.target.checked })}
                        className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                      />
                      <label htmlFor={`add-obligatoire-${id}`} className="text-sm text-gray-700">Document obligatoire</label>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleAddDocument(id)}
                        disabled={!addForm.nom.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="h-4 w-4" />
                        Ajouter
                      </button>
                      <button
                        onClick={() => { setAddingToSection(null); setAddForm({ nom: '', obligatoire: true }); }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        <XCircle className="h-4 w-4" />
                        Annuler
                      </button>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Bouton ajouter */}
              {addingToSection !== id && (
                <button
                  onClick={() => setAddingToSection(id)}
                  className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-green-400 hover:text-green-600 hover:bg-green-50 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="h-5 w-5" />
                  Ajouter un document
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderEnvelope1Section = () => {
    const isExpanded = expandedEnvelopes['env1'];
    const adminDocs = env1?.dossier_administratif?.documents_requis || [];
    const techDocs = env1?.dossier_technique_qualification_env1?.documents_requis || [];
    const adminStats = getCompletionStats('env1_admin', adminDocs);
    const techStats = getCompletionStats('env1_tech', techDocs);
    const totalDocs = adminDocs.length + techDocs.length;
    const totalChecked = adminStats.checked + techStats.checked;
    const totalPercentage = totalDocs > 0 ? Math.round((totalChecked / totalDocs) * 100) : 0;

    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-4 flex items-center justify-between transition-all hover:opacity-95 cursor-pointer"
        >
          <div className="flex items-center gap-4" onClick={() => toggleEnvelope('env1')}>
            <div className="p-2.5 bg-blue-500/20 backdrop-blur-sm rounded-lg">
              <Package className="h-5 w-5 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-bold text-white">Enveloppe 1</h3>
              <p className="text-sm text-white/80">Dossier Administratif & Technique</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2">
              <div className="text-right">
                <p className="text-sm font-bold text-white">{totalChecked}/{totalDocs}</p>
                <p className="text-xs text-white/70">documents</p>
              </div>
              <div className="relative w-10 h-10">
                <svg className="w-10 h-10 transform -rotate-90">
                  <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                  <circle
                    cx="20" cy="20" r="16" fill="none"
                    stroke={totalPercentage === 100 ? '#10b981' : '#ffffff'}
                    strokeWidth="3"
                    strokeDasharray={`${totalPercentage} 100`}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                  {totalPercentage}%
                </span>
              </div>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                exportEnvelopeToZip('Enveloppe_1_Administratif_Technique', ['env1_admin', 'env1_tech']);
              }}
              disabled={isExporting === 'Enveloppe_1_Administratif_Technique'}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50"
              title="Exporter en ZIP"
            >
              {isExporting === 'Enveloppe_1_Administratif_Technique' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              ZIP
            </button>

            <div className="p-1.5 bg-white/10 rounded-lg" onClick={() => toggleEnvelope('env1')}>
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-white" />
              ) : (
                <ChevronRight className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="p-5 space-y-4 animate-fadeIn">
            {renderSubSection(
              'env1_admin',
              'Dossier Administratif',
              'blue',
              adminDocs
            )}
            {renderSubSection(
              'env1_tech',
              'Dossier Technique',
              'purple',
              techDocs,
              env1?.dossier_technique_qualification_env1?.description
            )}
          </div>
        )}
      </div>
    );
  };

  const renderEnvelope3Section = () => {
    const isExpanded = expandedEnvelopes['env3'];
    const methodoDocs = env3?.offre_technique?.documents_requis || [];
    const equipeDocs = env3?.equipe_projet?.documents_equipe || [];
    const methodoStats = getCompletionStats('env3_methodo', methodoDocs);
    const equipeStats = getCompletionStats('env3_equipe', equipeDocs);
    const totalDocs = methodoDocs.length + equipeDocs.length;
    const totalChecked = methodoStats.checked + equipeStats.checked;
    const totalPercentage = totalDocs > 0 ? Math.round((totalChecked / totalDocs) * 100) : 0;

    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div
          className="w-full bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-4 flex items-center justify-between transition-all hover:opacity-95 cursor-pointer"
        >
          <div className="flex items-center gap-4" onClick={() => toggleEnvelope('env3')}>
            <div className="p-2.5 bg-amber-500/20 backdrop-blur-sm rounded-lg">
              <Package className="h-5 w-5 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-bold text-white">Enveloppe 3</h3>
              <p className="text-sm text-white/80">Offre Technique & Équipe Projet</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2" onClick={() => toggleEnvelope('env3')}>
              <div className="text-right">
                <p className="text-sm font-bold text-white">{totalChecked}/{totalDocs}</p>
                <p className="text-xs text-white/70">documents</p>
              </div>
              <div className="relative w-10 h-10">
                <svg className="w-10 h-10 transform -rotate-90">
                  <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                  <circle
                    cx="20" cy="20" r="16" fill="none"
                    stroke={totalPercentage === 100 ? '#10b981' : '#ffffff'}
                    strokeWidth="3"
                    strokeDasharray={`${totalPercentage} 100`}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                  {totalPercentage}%
                </span>
              </div>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                exportEnvelopeToZip('Enveloppe_3_Offre_Technique', ['env3_methodo', 'env3_equipe']);
              }}
              disabled={isExporting === 'Enveloppe_3_Offre_Technique'}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50"
              title="Exporter en ZIP"
            >
              {isExporting === 'Enveloppe_3_Offre_Technique' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              ZIP
            </button>

            <div className="p-1.5 bg-white/10 rounded-lg" onClick={() => toggleEnvelope('env3')}>
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-white" />
              ) : (
                <ChevronRight className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="p-5 space-y-4 animate-fadeIn">
            {env3?.description && (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-sm text-gray-600">{env3.description}</p>
              </div>
            )}
            {renderSubSection(
              'env3_methodo',
              'Offre Technique',
              'amber',
              methodoDocs
            )}
            {renderSubSection(
              'env3_equipe',
              'Équipe Projet',
              'orange',
              equipeDocs
            )}
          </div>
        )}
      </div>
    );
  };

  const renderEnvelopeSection = (
    id: string,
    title: string,
    subtitle: string,
    color: string,
    docs: any[],
    description?: string
  ) => {
    const isExpanded = expandedEnvelopes[id];
    const stats = getCompletionStats(id, docs || []);

    const colorConfig: Record<string, { gradient: string; icon: string; progressBg: string; progressFill: string }> = {
      blue: { 
        gradient: 'from-blue-600 to-blue-700', 
        icon: 'bg-blue-500/20', 
        progressBg: 'bg-blue-100',
        progressFill: 'bg-blue-600'
      },
      purple: { 
        gradient: 'from-purple-600 to-purple-700', 
        icon: 'bg-purple-500/20',
        progressBg: 'bg-purple-100',
        progressFill: 'bg-purple-600'
      },
      emerald: { 
        gradient: 'from-emerald-600 to-emerald-700', 
        icon: 'bg-emerald-500/20',
        progressBg: 'bg-emerald-100',
        progressFill: 'bg-emerald-600'
      },
      amber: { 
        gradient: 'from-amber-500 to-orange-500', 
        icon: 'bg-amber-500/20',
        progressBg: 'bg-amber-100',
        progressFill: 'bg-amber-500'
      },
      orange: { 
        gradient: 'from-orange-500 to-red-500', 
        icon: 'bg-orange-500/20',
        progressBg: 'bg-orange-100',
        progressFill: 'bg-orange-500'
      }
    };

    const config = colorConfig[color] || colorConfig.blue;

    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Header avec bouton collapse */}
        <div
          className={`w-full bg-gradient-to-r ${config.gradient} px-5 py-4 flex items-center justify-between transition-all hover:opacity-95 cursor-pointer`}
        >
          <div className="flex items-center gap-4" onClick={() => toggleEnvelope(id)}>
            <div className={`p-2.5 ${config.icon} backdrop-blur-sm rounded-lg`}>
              <Package className="h-5 w-5 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-bold text-white">{title}</h3>
              <p className="text-sm text-white/80">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-4"  onClick={() => toggleEnvelope(id)}>
            {/* Stats de complétion */}
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2">
              <div className="text-right">
                <p className="text-sm font-bold text-white">{stats.checked}/{stats.total}</p>
                <p className="text-xs text-white/70">documents</p>
              </div>
              <div className="relative w-10 h-10">
                <svg className="w-10 h-10 transform -rotate-90">
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke={stats.percentage === 100 ? '#10b981' : '#ffffff'}
                    strokeWidth="3"
                    strokeDasharray={`${stats.percentage} 100`}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                  {stats.percentage}%
                </span>
              </div>
            </div>

            {/* Bouton Export ZIP */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                exportEnvelopeToZip(title.replace(/[^a-zA-Z0-9]/g, '_'), [id]);
              }}
              disabled={isExporting === title.replace(/[^a-zA-Z0-9]/g, '_')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50"
              title="Exporter en ZIP"
            >
              {isExporting === title.replace(/[^a-zA-Z0-9]/g, '_') ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              ZIP
            </button>

            {/* Chevron */}
            <div className="p-1.5 bg-white/10 rounded-lg">
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-white" />
              ) : (
                <ChevronRight className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
        </div>

        {/* Contenu collapsible */}
        {isExpanded && (
          <div className="p-5 animate-fadeIn">
            {description && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-sm text-gray-600">{description}</p>
              </div>
            )}
            
            <div className="space-y-3">
              {docs?.map((doc, idx) => renderDocumentItem(doc, id, idx, color))}
              {(!docs || docs.length === 0) && (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">Aucun document requis</p>
                </div>
              )}
              
              {/* Formulaire d'ajout */}
              {addingToSection === id && (
                <div className="rounded-lg border-2 border-dashed border-green-400 bg-green-50 p-4">
                  <h5 className="font-semibold text-green-800 mb-3 flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Ajouter un document requis
                  </h5>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Nom du document *</label>
                      <input
                        type="text"
                        value={addForm.nom}
                        onChange={(e) => setAddForm({ ...addForm, nom: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Ex: Bordereau des prix"
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <input
                        type="text"
                        value={addForm.description || ''}
                        onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Description optionnelle"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Observations</label>
                      <input
                        type="text"
                        value={addForm.observations || ''}
                        onChange={(e) => setAddForm({ ...addForm, observations: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Observations optionnelles"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`add-obligatoire-${id}`}
                        checked={addForm.obligatoire ?? true}
                        onChange={(e) => setAddForm({ ...addForm, obligatoire: e.target.checked })}
                        className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                      />
                      <label htmlFor={`add-obligatoire-${id}`} className="text-sm text-gray-700">Document obligatoire</label>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleAddDocument(id)}
                        disabled={!addForm.nom.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="h-4 w-4" />
                        Ajouter
                      </button>
                      <button
                        onClick={() => { setAddingToSection(null); setAddForm({ nom: '', obligatoire: true }); }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        <XCircle className="h-4 w-4" />
                        Annuler
                      </button>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Bouton ajouter */}
              {addingToSection !== id && (
                <button
                  onClick={() => setAddingToSection(id)}
                  className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-green-400 hover:text-green-600 hover:bg-green-50 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="h-5 w-5" />
                  Ajouter un document
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileChange}
        className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif"
      />

      {/* Enveloppe 1 - Dossier Administratif & Technique */}
      {renderEnvelope1Section()}

      {/* Enveloppe 2 - Offre Financière */}
      {renderEnvelopeSection(
        'env2',
        'Enveloppe 2 - Offre Financière',
        'Documents de l\'offre financière',
        'emerald',
        env2?.offre_financiere?.documents_requis
      )}

      {/* Enveloppe 3 - Offre Technique & Équipe Projet */}
      {renderEnvelope3Section()}

      {/* File Preview Modal */}
      {previewFile && (() => {
        // Construire l'URL de preview (ajouter ?preview=true pour affichage inline)
        const getPreviewDisplayUrl = () => {
          if (aoId && previewFile.id) {
            return api.documents.getPreviewUrl(aoId, previewFile.id);
          }
          // Pour les fichiers locaux (blob URL), utiliser directement l'URL
          return previewFile.url;
        };
        const previewDisplayUrl = getPreviewDisplayUrl();
        
        return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-3">
                {getFileIcon(previewFile.type)}
                <div>
                  <h3 className="font-semibold text-gray-800">{previewFile.name}</h3>
                  <p className="text-sm text-gray-500">{formatFileSize(previewFile.size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Télécharger
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-gray-100 overflow-auto max-h-[70vh]">
              {previewFile.type.includes('image') ? (
                <img
                  src={previewDisplayUrl}
                  alt={previewFile.name}
                  className="max-w-full h-auto mx-auto rounded-lg shadow-lg"
                />
              ) : previewFile.type.includes('pdf') ? (
                <iframe
                  src={previewDisplayUrl}
                  className="w-full h-[60vh] rounded-lg bg-white"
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
        );
      })()}
    </div>
  );
}