
import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, AlertCircle, Upload, Archive, FolderOpen, Eye, X, Plus, Loader2, FileCheck, Trash2, Edit3, Save, Download, FileText, File as FileIcon } from 'lucide-react';
import { DocumentRequis, UploadedFileInfo } from '../types';
import { aoService } from '../services/api';
import { CONFIG } from '../config';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export interface EnvelopeSection {
  title: string;
  documents: DocumentRequis[];
  description?: React.ReactNode; 
  sectionKey?: string;
}

interface EnvelopeCardProps {
  title: string;
  subtitle: string;
  colorClass: string;
  documents?: DocumentRequis[];
  subSections?: EnvelopeSection[];
  icon: React.ElementType;
  isOpenDefault?: boolean;
  aoId?: string;
  lotNumber?: string | number | null;
  enveloppe?: string; // env1, env2, env3
  onUploadDocument?: (files: File[], docName: string, enveloppe: string, sectionId: string, documentIndex: number) => Promise<void>;
  onDeleteFile?: (fileId: string, sectionId: string, documentIndex: number) => Promise<void>;
  onDocumentDeleted?: (sectionId: string, index: number) => Promise<void>; // Callback quand un document requis est supprimé
  docStatusMap?: Record<string, DocumentRequis['status']>;
  docOverridesMap?: Record<string, Partial<DocumentRequis>>;
  addedDocsMap?: Record<string, DocumentRequis[]>;
  uploadedFilesMap?: Record<string, UploadedFileInfo[]>; // Fichiers uploadés (clé: "sectionId_documentIndex")
  // Permissions
  canEdit?: boolean;
  canUpload?: boolean;
  canDelete?: boolean;
}

// Modal pour voir les détails d'une exigence_descriptive longue
const ExigenceDescriptiveModal: React.FC<{ content: string; onClose: () => void }> = ({ content, onClose }) => {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden scale-100 transform transition-all">
        <div className="flex justify-between items-center p-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">Détail de l'exigence_descriptive</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <div className="p-6 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap max-h-[60vh] overflow-y-auto">
          {content}
        </div>
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

const DocumentsTable: React.FC<{ 
  initialDocuments: DocumentRequis[], 
  lotNumber?: string | number | null,
  onUpload?: (files: File[], docName: string, enveloppe: string, sectionId: string, documentIndex: number) => Promise<void>,
  onDeleteFile?: (fileId: string, sectionId: string, documentIndex: number) => Promise<void>,
  onDocumentDeleted?: (sectionId: string, index: number) => Promise<void>,
  aoId?: string,
  docStatusMap?: Record<string, DocumentRequis['status']>,
  docOverridesMap?: Record<string, Partial<DocumentRequis>>,
  addedDocsMap?: Record<string, DocumentRequis[]>,
  sectionKey?: string,
  enveloppe?: string,
  uploadedFilesMap?: Record<string, UploadedFileInfo[]>,
  // Permissions
  canEdit?: boolean,
  canUpload?: boolean,
  canDelete?: boolean
}> = ({ initialDocuments, lotNumber, onUpload, onDeleteFile, onDocumentDeleted, aoId, docStatusMap, docOverridesMap, addedDocsMap, sectionKey, enveloppe = 'env1', uploadedFilesMap, canEdit = true, canUpload = true, canDelete = true }) => {
  const [documents, setDocuments] = useState<DocumentRequis[]>(initialDocuments);
  const [modalContent, setModalContent] = useState<string | null>(null);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [expandedFilesIndex, setExpandedFilesIndex] = useState<number | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<UploadedFileInfo | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [docModalMode, setDocModalMode] = useState<'add' | 'edit'>('add');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [docForm, setDocForm] = useState({
    document: '',
    exigence_descriptive: '',
    eliminatoire: true, // Par défaut true
    reference: '',
    type: 'commun' as 'commun' | string
  });
  const [overrideMap, setOverrideMap] = useState<Record<string, Partial<DocumentRequis>>>(docOverridesMap || {});
  const [addedMap, setAddedMap] = useState<Record<string, DocumentRequis[]>>(addedDocsMap || {});

  const storageKey = aoId ? `ao:${aoId}:lot:${lotNumber ?? 'global'}:docStatus` : null;

  const getLegacyDocStorageKey = (doc: DocumentRequis) => {
    if (doc.id) return `id:${doc.id}`;
    const parts = [doc.document, doc.exigence_descriptive, doc.reference, doc.lotNumber, doc.applicabilite]
      .map(v => (v ?? '').toString());
    return `sig:${parts.join('|')}`;
  };

  const getDocStorageKey = (doc: DocumentRequis) => {
    const baseKey = getLegacyDocStorageKey(doc);
    const sectionPrefix = sectionKey || 'global';
    return `section:${sectionPrefix}:${baseKey}`;
  };

  useEffect(() => {
    if (docOverridesMap && Object.keys(docOverridesMap).length > 0) {
      setOverrideMap(docOverridesMap);
    }
  }, [docOverridesMap]);

  useEffect(() => {
    if (addedDocsMap && Object.keys(addedDocsMap).length > 0) {
      setAddedMap(addedDocsMap);
    }
  }, [addedDocsMap]);

  useEffect(() => {
    const applyMap = (docsList: DocumentRequis[], map?: Record<string, DocumentRequis['status']>) => {
      if (!map) return null;
      return docsList.map(doc => {
        const key = getDocStorageKey(doc);
        const legacyKey = getLegacyDocStorageKey(doc);
        const storedStatus = map[key] ?? map[legacyKey];
        if (!storedStatus) return doc;

        // Normaliser l'ancien statut "uploaded" vers "validated" (checkbox indépendant de l'upload)
        const normalizedStatus = storedStatus === 'uploaded' ? 'validated' : storedStatus;
        return { ...doc, status: normalizedStatus };
      });
    };

    const mergedDocs = initialDocuments.map(doc => {
      const key = getDocStorageKey(doc);
      return overrideMap[key] ? { ...doc, ...overrideMap[key] } : doc;
    });
    const extraDocs = sectionKey && addedMap[sectionKey] ? addedMap[sectionKey] : [];

    const baseDocs = [...mergedDocs, ...extraDocs];

    let localMap: Record<string, DocumentRequis['status']> | null = null;

    if (storageKey) {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        try {
          localMap = JSON.parse(stored) as Record<string, DocumentRequis['status']>;
        } catch {
          localMap = null;
        }
      }
    }

    // Fusionner: docStatusMap (backend) a priorité, localStorage sert de fallback
    const mergedMap = docStatusMap && Object.keys(docStatusMap).length > 0
      ? { ...(localMap || {}), ...docStatusMap }
      : localMap;

    if (mergedMap && Object.keys(mergedMap).length > 0) {
      const updated = applyMap(baseDocs, mergedMap);
      if (updated) {
        setDocuments(updated);
        return;
      }
    }

    setDocuments(baseDocs);
  }, [initialDocuments, storageKey, docStatusMap, overrideMap, addedMap, sectionKey, uploadedFilesMap]);

  const mergeAndPersistDocStatus = (target: 'local' | 'backend') => {
    if (!storageKey) return;

    let baseMap: Record<string, DocumentRequis['status']> = {};

    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        baseMap = JSON.parse(stored) as Record<string, DocumentRequis['status']>;
      } catch {
        baseMap = {};
      }
    }

    // Nettoyer les anciennes clés de la section courante puis réinjecter l'état actuel
    const sectionPrefix = `section:${sectionKey || 'global'}:`;
    Object.keys(baseMap).forEach(key => {
      if (key.startsWith(sectionPrefix)) {
        delete baseMap[key];
      }
    });

    documents.forEach(doc => {
      if (doc.status) {
        baseMap[getDocStorageKey(doc)] = doc.status;
      }
    });

    localStorage.setItem(storageKey, JSON.stringify(baseMap));

    // Sauvegarder dans le backend seulement si l'utilisateur a la permission d'édition
    if (target === 'backend' && aoId && canEdit) {
      aoService.updateJsonPath(aoId, 'ui_state.docStatus', baseMap).catch(() => {
        // ignore sync errors
      });
    }
  };

  useEffect(() => {
    mergeAndPersistDocStatus('local');
  }, [documents, storageKey, sectionKey]);

  useEffect(() => {
    if (!aoId) return;
    mergeAndPersistDocStatus('backend');
  }, [documents, aoId, storageKey, sectionKey]);

  const handleAddDocument = () => {
    setDocModalMode('add');
    setEditingIndex(null);
    setEditingKey(null);
    setDocForm({ document: '', exigence_descriptive: '', eliminatoire: false, reference: '', type: 'commun' });
    setIsDocModalOpen(true);
  };

  const handleEditDocument = (index: number) => {
    const doc = documents[index];
    setDocModalMode('edit');
    setEditingIndex(index);
    setEditingKey(getDocStorageKey(doc));
    // Normaliser l'applicabilité pour l'affichage : "Commun" -> "commun"
    const normalizedType = (doc.applicabilite || 'commun').toLowerCase() === 'commun' 
      ? 'commun' 
      : doc.applicabilite || 'commun';
    setDocForm({
      document: doc.document || '',
      exigence_descriptive: doc.exigence_descriptive || '',
      eliminatoire: doc.eliminatoire !== undefined ? doc.eliminatoire : true,
      reference: doc.reference || '',
      type: normalizedType
    });
    setIsDocModalOpen(true);
  };

  const handleSaveDocument = () => {
    if (!docForm.document.trim()) return;

    if (docModalMode === 'add') {
      // Convertir le type en applicabilité : "commun" -> "Commun", autres valeurs inchangées
      const applicabilite = docForm.type.toLowerCase() === 'commun' 
        ? 'Commun' 
        : docForm.type.trim();
      
      const newDoc: DocumentRequis = {
        id: `manual_${Date.now()}`,
        scope: 'GLOBAL',
        document: docForm.document.trim(),
        exigence_descriptive: docForm.exigence_descriptive.trim() || null,
        applicabilite: applicabilite,
        eliminatoire: docForm.eliminatoire !== undefined ? docForm.eliminatoire : true,
        reference: docForm.reference.trim() || null,
        status: 'pending'
      };
      setDocuments(prev => [...prev, newDoc]);

      if (sectionKey) {
        const nextAdded = {
          ...addedMap,
          [sectionKey]: [...(addedMap[sectionKey] || []), newDoc]
        };
        setAddedMap(nextAdded);
        if (aoId && canEdit) {
          aoService.updateJsonPath(aoId, 'ui_state.addedDocs', nextAdded).catch(() => {
            // ignore sync errors
          });
        }
      }
    }

    if (docModalMode === 'edit' && editingIndex !== null) {
      // Convertir le type en applicabilité : "commun" -> "Commun", autres valeurs inchangées
      const applicabilite = docForm.type.toLowerCase() === 'commun' 
        ? 'Commun' 
        : docForm.type.trim();
      
      const updatedDoc = {
        ...documents[editingIndex],
        document: docForm.document.trim(),
        exigence_descriptive: docForm.exigence_descriptive.trim() || null,
        applicabilite: applicabilite,
        eliminatoire: docForm.eliminatoire !== undefined ? docForm.eliminatoire : true,
        reference: docForm.reference.trim() || null
      };
      setDocuments(prev => prev.map((doc, i) => (i === editingIndex ? updatedDoc : doc)));

      if (sectionKey && addedMap[sectionKey]) {
        const nextAdded = {
          ...addedMap,
          [sectionKey]: addedMap[sectionKey].map(doc => (doc.id === updatedDoc.id ? updatedDoc : doc))
        };
        setAddedMap(nextAdded);
        if (aoId && canEdit) {
          aoService.updateJsonPath(aoId, 'ui_state.addedDocs', nextAdded).catch(() => {
            // ignore sync errors
          });
        }
      }

      const newKey = getDocStorageKey(updatedDoc);
      const nextOverrides = { ...overrideMap };
      if (editingKey) {
        delete nextOverrides[editingKey];
      }
      nextOverrides[newKey] = {
        document: updatedDoc.document,
        exigence_descriptive: updatedDoc.exigence_descriptive,
        applicabilite: updatedDoc.applicabilite,
        eliminatoire: updatedDoc.eliminatoire,
        reference: updatedDoc.reference
      };
      setOverrideMap(nextOverrides);
      if (aoId && canEdit) {
        aoService.updateJsonPath(aoId, 'ui_state.docOverrides', nextOverrides).catch(() => {
          // ignore sync errors
        });
      }
    }

    setIsDocModalOpen(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, index: number, docName: string) => {
    if (e.target.files && e.target.files.length > 0 && onUpload) {
        const files: File[] = Array.from(e.target.files);
        setUploadingIndex(index);
        try {
            // Passer les informations de section et d'index au handler d'upload
            const effectiveSectionKey = sectionKey || 'env1_admin';
            await onUpload(files, docName, enveloppe, effectiveSectionKey, index);
            // Ne pas modifier le status - le checkbox reste indépendant
        } catch (error) {
            console.error("Upload failed", error);
            alert("Erreur lors du téléversement");
        } finally {
            setUploadingIndex(null);
        }
    }
  };

  // Fonction pour obtenir les fichiers uploadés pour un document
  const getUploadedFilesForDoc = (index: number): UploadedFileInfo[] => {
    if (!uploadedFilesMap) return [];
    const effectiveSectionKey = sectionKey || 'env1_admin';
    const key = `${effectiveSectionKey}_${index}`;
    return uploadedFilesMap[key] || [];
  };

  // Fonction pour télécharger/visualiser un fichier
  const handleDownloadFile = async (file: UploadedFileInfo) => {
    if (!aoId) return;
    try {
      const blob = await aoService.getEnvelopeFile(aoId, file.id);
      if (blob) {
        saveAs(blob, file.name);
      } else {
        alert('Impossible de télécharger le fichier');
      }
    } catch (error) {
      console.error('Erreur téléchargement:', error);
      alert('Erreur lors du téléchargement');
    }
  };

  // Fonction pour prévisualiser un fichier
  const handlePreviewFile = async (file: UploadedFileInfo) => {
    if (!aoId) return;
    try {
      const blob = await aoService.getEnvelopeFile(aoId, file.id);
      if (blob) {
        const url = window.URL.createObjectURL(blob);
        setPreviewUrl(url);
        setPreviewFile(file);
      } else {
        alert('Impossible de prévisualiser le fichier');
      }
    } catch (error) {
      console.error('Erreur prévisualisation:', error);
      alert('Erreur lors de la prévisualisation');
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

  // Fonction pour supprimer un fichier uploadé
  const handleDeleteUploadedFile = async (file: UploadedFileInfo, docIndex: number) => {
    if (!aoId || !onDeleteFile) return;
    
    const confirmed = window.confirm(
      `Voulez-vous supprimer ce fichier ?\n\n"${file.name}"\n\nCette action est irréversible.`
    );
    
    if (!confirmed) return;
    
    setDeletingFileId(file.id);
    try {
      const effectiveSectionKey = sectionKey || 'env1_admin';
      await onDeleteFile(file.id, effectiveSectionKey, docIndex);
    } catch (error) {
      console.error('Erreur suppression:', error);
      alert('Erreur lors de la suppression');
    } finally {
      setDeletingFileId(null);
    }
  };

  // Toggle l'affichage des fichiers pour un document
  const toggleFilesExpand = (index: number) => {
    setExpandedFilesIndex(prev => prev === index ? null : index);
  };

  const toggleDocumentStatus = (index: number) => {
    setDocuments(prev => prev.map((doc, i) => {
        if (i !== index) return doc;
        const newStatus = doc.status === 'validated' ? 'pending' : 'validated';
        return { ...doc, status: newStatus };
    }));
  };

  const handleDeleteDocument = async (index: number) => {
    const doc = documents[index];
    const confirmed = window.confirm(
      `Voulez-vous supprimer ce document ?\n\n"${doc.document}"\n\nCette action est irréversible.`
    );
    
    if (confirmed) {
      try {
        // Vérifier si c'est un document ajouté manuellement
        const isManuallyAdded = doc.id && doc.id.startsWith('manual_');
        
        // Supprimer tous les fichiers uploadés associés à ce document
        const uploadedFiles = getUploadedFilesForDoc(index);
        if (uploadedFiles.length > 0 && onDeleteFile) {
          const effectiveSectionKey = sectionKey || 'env1_admin';
          for (const file of uploadedFiles) {
            try {
              await onDeleteFile(file.id, effectiveSectionKey, index);
              console.log(`Fichier ${file.name} supprimé avec le document`);
            } catch (error) {
              console.error(`Erreur suppression fichier ${file.name}:`, error);
            }
          }
        }
        
        // Si c'est un document backend, appeler l'API
        if (aoId && sectionKey && !isManuallyAdded) {
          const deleteIndex = doc.originalIndex !== undefined ? doc.originalIndex : index;
          const lotIdx = doc.lotIndex;
          
          console.log(`Suppression document backend: sectionKey=${sectionKey}, deleteIndex=${deleteIndex}, lotIndex=${lotIdx}`);
          
          await aoService.deleteDocumentRequis(aoId, sectionKey, deleteIndex, lotIdx);
          
          // Notifier le parent pour mettre à jour les données complètes de l'AO
          if (onDocumentDeleted) {
            await onDocumentDeleted(sectionKey, deleteIndex);
          }
        }

        // Mettre à jour l'état local IMMÉDIATEMENT
        setDocuments(prev => prev.filter((_, i) => i !== index));

        // Nettoyer les overrides
        const docKey = getDocStorageKey(doc);
        if (overrideMap[docKey]) {
          const nextOverrides = { ...overrideMap };
          delete nextOverrides[docKey];
          setOverrideMap(nextOverrides);
          if (aoId && canEdit) {
            aoService.updateJsonPath(aoId, 'ui_state.docOverrides', nextOverrides).catch(() => {
              // ignore sync errors
            });
          }
        }

        // Si c'est un document ajouté manuellement, le retirer de addedMap
        if (sectionKey && isManuallyAdded) {
          const nextAdded = {
            ...addedMap,
            [sectionKey]: (addedMap[sectionKey] || []).filter(d => d.id !== doc.id)
          };
          setAddedMap(nextAdded);
          if (aoId && canEdit) {
            aoService.updateJsonPath(aoId, 'ui_state.addedDocs', nextAdded).catch(() => {
              // ignore sync errors
            });
          }
        }
      } catch (error) {
        console.error('Erreur lors de la suppression du document:', error);
        alert('Erreur lors de la suppression du document. Veuillez réessayer.');
      }
    }
  };

  return (
    <div className="overflow-x-auto relative">
      {modalContent && <ExigenceDescriptiveModal content={modalContent} onClose={() => setModalContent(null)} />}
      {isDocModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">
                {docModalMode === 'add' ? 'Ajouter un document' : 'Modifier le document'}
              </h3>
              <button onClick={() => setIsDocModalOpen(false)} className="p-1 hover:bg-gray-100 rounded-full transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom du document *</label>
                <input
                  type="text"
                  value={docForm.document}
                  onChange={(e) => setDocForm({ ...docForm, document: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: Attestation fiscale"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">exigence_descriptive</label>
                <textarea
                  value={docForm.exigence_descriptive}
                  onChange={(e) => setDocForm({ ...docForm, exigence_descriptive: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="exigence_descriptive optionnelle"
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Référence</label>
                <input
                  type="text"
                  value={docForm.reference}
                  onChange={(e) => setDocForm({ ...docForm, reference: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Référence (optionnel)"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type / Applicabilité</label>
                <input
                  type="text"
                  value={docForm.type}
                  onChange={(e) => setDocForm({ ...docForm, type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: commun, Lot 1, Lot 2, etc."
                />
                <p className="text-xs text-gray-500 mt-1">Entrez "commun" ou le numéro de lot (Ex: Lot 1)</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={docForm.eliminatoire}
                  onChange={(e) => setDocForm({ ...docForm, eliminatoire: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                />
                Document éliminatoire
              </label>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
              <button
                onClick={() => setIsDocModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 rounded-lg"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveDocument}
                disabled={!docForm.document.trim()}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
      
      <table className="w-full text-left text-sm text-gray-600">
        <thead className="bg-gray-50 text-xs uppercase font-semibold text-gray-500 border-b">
          <tr>
            <th className="px-6 py-3 w-10 text-center">Fait</th>
            <th className="px-6 py-3 w-1/3">Document Requis</th>
            <th className="px-6 py-3">exigence_descriptive / Référence</th>
            <th className="px-6 py-3 text-center">Type</th>
            <th className="px-6 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {documents.map((doc, idx) => {
            const isLongexigence_descriptive = doc.exigence_descriptive && doc.exigence_descriptive.length > 40;
            const isDone = doc.status === 'validated';
            const isUploading = uploadingIndex === idx;
            const uploadedFiles = getUploadedFilesForDoc(idx);
            const hasFiles = uploadedFiles.length > 0;
            const isExpanded = expandedFilesIndex === idx;
            
            return (
              <React.Fragment key={idx}>
              <tr className={`hover:bg-gray-50/50 transition-colors duration-200 group ${isDone ? 'bg-green-50' : ''}`}>
                <td className="px-6 py-4 text-center">
                   <div className="flex justify-center items-center">
                     <input 
                        type="checkbox" 
                        checked={isDone}
                        onChange={() => toggleDocumentStatus(idx)}
                        className={`w-5 h-5 rounded border-gray-300 focus:ring-2 cursor-pointer transition-colors ${
                          isDone 
                            ? 'text-green-600 focus:ring-green-500 border-green-500' 
                            : 'text-gray-400 focus:ring-blue-500 hover:border-blue-400'
                        }`}
                     />
                   </div>
                </td>
                <td className="px-6 py-4 font-medium text-gray-900">
                  <div className="flex flex-col">
                    <span className={`transition-colors duration-200 ${isDone ? 'line-through text-green-900/50' : ''}`}>
                        {doc.document}
                    </span>
                    {/* Affichage compact des fichiers uploadés */}
                    {hasFiles && (
                      <button
                        onClick={() => toggleFilesExpand(idx)}
                        className="mt-1 text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 w-fit"
                      >
                        <FileIcon className="w-3 h-3" />
                        <span>{uploadedFiles.length} fichier{uploadedFiles.length > 1 ? 's' : ''}</span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    )}
                  </div>
                  {(doc.eliminatoire === undefined || doc.eliminatoire === null || doc.eliminatoire === true) && (
                    <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-red-100 text-red-700 border border-red-200">
                      Éliminatoire
                    </span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <div className={`flex flex-col items-start gap-1 transition-opacity duration-200 ${isDone ? 'opacity-50' : ''}`}>
                    <span className="text-gray-700 block max-w-[200px]">
                      {isLongexigence_descriptive ? (
                        <div className="flex items-center gap-2">
                           <span className="truncate max-w-[150px]">{doc.exigence_descriptive}</span>
                           <button 
                            onClick={() => setModalContent(doc.exigence_descriptive || '')}
                            className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded transition-colors"
                            title="Voir le détail"
                           >
                             <Eye className="w-3.5 h-3.5" />
                           </button>
                        </div>
                      ) : (
                        doc.exigence_descriptive || "Standard"
                      )}
                    </span>
                    {doc.reference && <span className="text-xs text-gray-400 font-mono bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">Ref: {doc.reference}</span>}
                  </div>
                </td>
                <td className="px-6 py-4 text-center">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    doc.applicabilite === 'par_concurrent' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'
                  } ${isDone ? 'opacity-50' : ''}`}>
                    {doc.applicabilite === 'par_concurrent' 
                      ? 'Commun' 
                      : doc.applicabilite === 'par_lot' 
                        ? `Lot ${doc.lotNumber || lotNumber || '?'}` 
                        : doc.applicabilite || 'N/A'}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {canUpload && onUpload ? (
                        <label className={`cursor-pointer p-2 rounded-lg transition-colors inline-flex items-center gap-2 text-xs font-semibold border border-transparent ${
                            isDone 
                            ? 'text-green-600 hover:text-green-800 hover:bg-green-100' 
                            : 'text-blue-600 hover:text-blue-800 hover:bg-blue-50'
                        }`}
                        title="Cliquez pour sélectionner un ou plusieurs fichiers"
                        >
                            <input 
                                type="file" 
                                className="hidden" 
                                disabled={isUploading}
                                multiple
                                onChange={(e) => handleFileUpload(e, idx, doc.document || `doc-${idx}`)}
                            />
                            {isUploading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Upload className="w-4 h-4" />
                            )}
                            <span className="hidden xl:inline">{isUploading ? '...' : 'Téléverser'}</span>
                        </label>
                    ) : null}
                    {canEdit && (
                      <button
                        onClick={() => handleEditDocument(idx)}
                        className="p-2 hover:bg-blue-50 rounded-lg transition-colors text-blue-600 opacity-0 group-hover:opacity-100"
                        title="Modifier le document"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => handleDeleteDocument(idx)}
                        className="p-2 hover:bg-red-50 rounded-lg transition-colors text-red-600 opacity-0 group-hover:opacity-100"
                        title="Supprimer le document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              {/* Ligne d'expansion pour afficher les fichiers uploadés */}
              {isExpanded && hasFiles && (
                <tr className="bg-blue-50/50">
                  <td colSpan={5} className="px-6 py-3">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-gray-600 mb-2">
                        Fichiers uploadés ({uploadedFiles.length})
                      </div>
                      {uploadedFiles.map((file, fileIdx) => (
                        <div 
                          key={file.id || fileIdx}
                          className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-gray-200 shadow-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <span className="text-sm font-medium text-gray-800 truncate block">
                                {file.name}
                              </span>
                              <span className="text-xs text-gray-400">
                                {file.uploadedAt ? new Date(file.uploadedAt).toLocaleDateString('fr-FR', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                }) : 'Date inconnue'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {canPreview(file.name) && (
                              <button
                                onClick={() => handlePreviewFile(file)}
                                className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                                title="Visualiser"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDownloadFile(file)}
                              className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                              title="Télécharger"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            {onDeleteFile && (
                              <button
                                onClick={() => handleDeleteUploadedFile(file, idx)}
                                disabled={deletingFileId === file.id}
                                className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50"
                                title="Supprimer"
                              >
                                {deletingFileId === file.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
      
      {/* Zone Ajouter Document */}
      <div className="p-2 border-t border-gray-100 bg-gray-50/50">
        <button 
          onClick={handleAddDocument}
          className="w-full py-2 border border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-all flex items-center justify-center gap-2 text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Ajouter un document
        </button>
      </div>

      {documents.length === 0 && (
        <div className="px-6 py-8 text-center text-gray-400 italic bg-white">
          Aucun document requis pour cette section.
        </div>
      )}

      {/* Modal de prévisualisation */}
      {previewFile && previewUrl && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex justify-between items-center p-4 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-blue-700">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-white">{previewFile.name}</h3>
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
              {previewFile.name.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewUrl}
                  className="w-full h-full min-h-[600px] bg-white rounded-lg shadow"
                  title={previewFile.name}
                />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <img
                    src={previewUrl}
                    alt={previewFile.name}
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
                onClick={() => previewFile && handleDownloadFile(previewFile)}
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

export const EnvelopeFolder: React.FC<{
  section: EnvelopeSection,
  lotNumber?: string | number | null,
  onUpload?: (files: File[], docName: string, enveloppe: string, sectionId: string, documentIndex: number) => Promise<void>,
  onDeleteFile?: (fileId: string, sectionId: string, documentIndex: number) => Promise<void>,
  onDocumentDeleted?: (sectionId: string, index: number) => Promise<void>,
  aoId?: string,
  docStatusMap?: Record<string, DocumentRequis['status']>,
  docOverridesMap?: Record<string, Partial<DocumentRequis>>,
  addedDocsMap?: Record<string, DocumentRequis[]>,
  enveloppe?: string,
  uploadedFilesMap?: Record<string, UploadedFileInfo[]>,
  canEdit?: boolean,
  canUpload?: boolean,
  canDelete?: boolean
}> = ({ section, lotNumber, onUpload, onDeleteFile, onDocumentDeleted, aoId, docStatusMap, docOverridesMap, addedDocsMap, enveloppe = 'env1', uploadedFilesMap, canEdit = true, canUpload = true, canDelete = true }) => {
  const [isOpen, setIsOpen] = useState(true);
  
  // Calculer les stats
  const totalDocs = section.documents.length;
  const uploadedDocs = section.documents.filter(d => d.status === 'validated' || d.status === 'uploaded').length;
  
  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-sm hover:shadow-md transition-all">
      <div 
        onClick={() => setIsOpen(!isOpen)} 
        className="p-4 bg-gradient-to-r from-gray-50 to-white flex justify-between items-center cursor-pointer hover:from-blue-50 hover:to-white transition-all select-none group"
      >
         <div className="flex items-center gap-3 flex-1">
           <div className="p-2 bg-blue-100 text-blue-600 rounded-lg group-hover:bg-blue-600 group-hover:text-white transition-all">
             <FolderOpen className="w-5 h-5" />
           </div>
           <div className="flex-1">
             <span className="font-bold text-gray-900 block text-base">{section.title}</span>
             <div className="flex items-center gap-2 mt-1">
               <span className="text-xs text-gray-500">
                 {uploadedDocs}/{totalDocs} documents complétés
               </span>
               {uploadedDocs === totalDocs && totalDocs > 0 && (
                 <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">
                   ✓ Complet
                 </span>
               )}
             </div>
           </div>
         </div>
         <div className="flex items-center gap-3">
           <span className="text-xs font-bold text-gray-500 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-lg">
             {totalDocs} doc{totalDocs > 1 ? 's' : ''}
           </span>
           <div className="p-1.5 bg-gray-100 rounded-lg group-hover:bg-blue-100 transition-colors">
             {isOpen ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
           </div>
         </div>
      </div>
      
      {isOpen && (
         <div className="border-t border-gray-200">
           {section.description && (
             <div className="bg-amber-50 px-6 py-4 border-b border-amber-100 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-900 leading-relaxed">
                  {section.description}
                </div>
             </div>
           )}
           <DocumentsTable initialDocuments={section.documents} lotNumber={lotNumber} onUpload={onUpload} onDeleteFile={onDeleteFile} onDocumentDeleted={onDocumentDeleted} aoId={aoId} docStatusMap={docStatusMap} docOverridesMap={docOverridesMap} addedDocsMap={addedDocsMap} sectionKey={section.sectionKey} enveloppe={enveloppe} uploadedFilesMap={uploadedFilesMap} canEdit={canEdit} canUpload={canUpload} canDelete={canDelete} />
         </div>
      )}
    </div>
  );
};

export const EnvelopeCard: React.FC<EnvelopeCardProps> = ({ 
  title, 
  subtitle, 
  colorClass, 
  documents,
  subSections,
  icon: Icon,
  isOpenDefault = false,
  aoId,
  lotNumber,
  enveloppe = 'env1',
  onUploadDocument,
  onDeleteFile,
  onDocumentDeleted,
  docStatusMap,
  docOverridesMap,
  addedDocsMap,
  uploadedFilesMap,
  canEdit = true,
  canUpload = true,
  canDelete = true
}) => {
  const [isOpen, setIsOpen] = useState(isOpenDefault);
  const [isExporting, setIsExporting] = useState(false);

  // Combine docs for progress
  const allDocs = subSections ? subSections.flatMap(s => s.documents) : (documents || []);
  const totalDocs = allDocs.length;
  // Simulated progress based on checked state or mock logic
  // Here we still rely on 'validated' or 'uploaded' status for progress calculation
  const uploadedDocs = allDocs.filter(d => d.status === 'validated' || d.status === 'uploaded').length; 
  const progress = totalDocs > 0 ? (uploadedDocs / totalDocs) * 100 : 0;

  // Fonction d'export ZIP
  const handleExportZip = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Empêcher l'ouverture/fermeture de l'accordéon
    
    if (!aoId) {
      alert('ID de l\'AO non disponible pour l\'export');
      return;
    }

    setIsExporting(true);
    
    try {
      const zip = new JSZip();
      
      // Récupérer la liste des documents originaux de l'AO
      const originalDocs = await aoService.getUploadedDocuments(aoId);
      
      if (originalDocs.length === 0) {
        alert('Aucun document disponible pour cette enveloppe');
        setIsExporting(false);
        return;
      }
      
      // Pour chaque document, récupérer le fichier
      let filesAdded = 0;
      for (const doc of originalDocs) {
        try {
          const blob = await aoService.getDocumentFile(aoId, doc.name);
          if (blob) {
            zip.file(doc.name, blob);
            filesAdded++;
          }
        } catch (err) {
          console.warn(`Impossible de récupérer: ${doc.name}`, err);
        }
      }
      
      // Vérifier si des fichiers ont été ajoutés
      if (filesAdded === 0) {
        alert('Aucun fichier n\'a pu être récupéré pour l\'export');
        return;
      }
      
      // Générer et télécharger le ZIP
      const content = await zip.generateAsync({ type: 'blob' });
      const sanitizedName = title.replace(/[^a-zA-Z0-9àâäéèêëïîôùûüç]/gi, '_');
      saveAs(content, `${sanitizedName}_${aoId.slice(0, 8)}.zip`);
    } catch (error) {
      console.error('Erreur lors de l\'export ZIP:', error);
      alert('Erreur lors de la création du fichier ZIP');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full mb-4 overflow-hidden bg-white border border-gray-100 rounded-xl shadow-sm transition-all duration-300">
      {/* Header (Accordion Trigger) */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className={`${colorClass} p-5 cursor-pointer flex items-center justify-between text-white transition-colors relative overflow-hidden group`}
      >
        {/* Subtle pattern overlay */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_1px_1px,_rgba(255,255,255,0.4)_1px,_transparent_0)] bg-[length:20px_20px]"></div>

        <div className="flex items-center gap-4 z-10">
          <div className="p-3 bg-white/20 rounded-lg backdrop-blur-sm">
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-lg leading-tight">{title}</h3>
            <p className="text-white/80 text-sm font-medium">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-6 z-10">
          {/* Progress Mini Widget */}
          <div className="flex items-center gap-3 bg-black/20 py-2 px-4 rounded-full">
            <div className="text-right">
              <span className="block text-xs font-semibold opacity-80 uppercase tracking-wide">Documents</span>
              <span className="block text-sm font-bold">{uploadedDocs}/{totalDocs}</span>
            </div>
            <div className="relative w-10 h-10">
               <svg className="w-full h-full transform -rotate-90">
                <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-white/10" />
                <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-white" strokeDasharray={100} strokeDashoffset={100 - progress} />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">
                {Math.round(progress)}%
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={handleExportZip}
              disabled={isExporting}
              className={`p-2 hover:bg-white/20 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium ${
                isExporting ? 'opacity-50 cursor-wait' : ''
              }`}
              title="Télécharger les documents en ZIP"
            >
               {isExporting ? (
                 <Loader2 className="w-4 h-4 animate-spin" />
               ) : (
                 <Archive className="w-4 h-4" />
               )}
               <span className="hidden sm:inline">{isExporting ? 'Export...' : 'ZIP'}</span>
            </button>
            <div className="p-2 hover:bg-white/20 rounded-full transition-colors">
              {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </div>
          </div>
        </div>
      </div>

      {/* Accordion Content */}
      <div className={`transition-[max-height,opacity] duration-300 ease-in-out ${isOpen ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'}`}>
        {subSections ? (
           <div className="p-4 space-y-3 bg-gray-50/50 max-h-[600px] overflow-y-auto">
             {subSections.map((section, idx) => (
               <EnvelopeFolder key={idx} section={section} lotNumber={lotNumber} onUpload={onUploadDocument} onDeleteFile={onDeleteFile} onDocumentDeleted={onDocumentDeleted} aoId={aoId} docStatusMap={docStatusMap} docOverridesMap={docOverridesMap} addedDocsMap={addedDocsMap} enveloppe={enveloppe} uploadedFilesMap={uploadedFilesMap} canEdit={canEdit} canUpload={canUpload} canDelete={canDelete} />
             ))}
           </div>
        ) : (
           <div className="p-0">
             <DocumentsTable initialDocuments={documents || []} lotNumber={lotNumber} onUpload={onUploadDocument} onDeleteFile={onDeleteFile} aoId={aoId} docStatusMap={docStatusMap} docOverridesMap={docOverridesMap} addedDocsMap={addedDocsMap} sectionKey="global" enveloppe={enveloppe} uploadedFilesMap={uploadedFilesMap} canEdit={canEdit} canUpload={canUpload} canDelete={canDelete} />
           </div>
        )}
      </div>
    </div>
  );
};
