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
  ,MapPin, Calendar
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { api } from '../../../api/client';

interface EnvelopesSectionProps {
  data: any;
  aoId?: string;  // ID de l'appel d'offres pour les API
  onDataUpdate?: (newData: any) => void;
  lotNumber?: number;  // Numéro du lot courant (pour afficher "Lot X" sur les documents par_lot)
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

export function EnvelopesSection({ data, aoId, onDataUpdate, lotNumber = 1 }: EnvelopesSectionProps) {
  const [expandedEnvelopes, setExpandedEnvelopes] = useState<Record<string, boolean>>({
    env1: true,
    env1_admin: true,
    env1_tech: false,
    env1_depot_physique: false,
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
  
  // États pour l'édition et l'ajout de documents
  const [editingDoc, setEditingDoc] = useState<{ envelopeId: string; index: number } | null>(null);
  const [editForm, setEditForm] = useState<DocumentRequisItem>({ nom: '', obligatoire: true });
  const [addingToSection, setAddingToSection] = useState<string | null>(null);
  const [addForm, setAddForm] = useState<DocumentRequisItem>({ nom: '', obligatoire: true });
  
  // État local pour les données modifiées
  const [localData, setLocalData] = useState<any>(data);
  const [documentsLoaded, setDocumentsLoaded] = useState(false);
  // Clé pour forcer le rechargement quand les données JSON changent
  const [dataKey, setDataKey] = useState<string>('');

  // Calculer une clé basée sur les données pour détecter les changements significatifs
  const computeDataKey = (d: any): string => {
    if (!d) return '';
    // Utiliser l'ID et une représentation des états "completed" des documents
    try {
      const dataToUse = d?.lots?.[0] || d;
      const completedStates: boolean[] = [];
      
      // Collecter les états completed de toutes les sections
      const sections = [
        { enveloppe: 'enveloppe_1', section: 'dossier_administratif', listName: 'documents_requis' },
        { enveloppe: 'enveloppe_1', section: 'dossier_technique_qualification_env1', listName: 'documents_requis' },
        { enveloppe: 'documentation_technique_depot_physique', section: 'root', listName: 'documents_concernes' },
        { enveloppe: 'enveloppe_2', section: 'offre_financiere', listName: 'documents_requis' },
        { enveloppe: 'enveloppe_3', section: 'offre_technique', listName: 'documents_requis' },
        { enveloppe: 'enveloppe_3', section: 'equipe_projet', listName: 'documents_equipe' },
      ];
      
      sections.forEach(({ enveloppe, section, listName }) => {
        let docs: any[] = [];
        if (enveloppe === 'documentation_technique_depot_physique') {
          docs = dataToUse?.documentation_technique_depot_physique?.[listName] || [];
        } else {
          docs = dataToUse?.[enveloppe]?.[section]?.[listName] || [];
        }
        docs.forEach((doc: any) => {
          completedStates.push(doc?.completed === true);
        });
      });
      
      return `${d?.id || ''}-${completedStates.join(',')}`;
    } catch {
      return d?.id || '';
    }
  };

  // Charger les documents quand les données changent significativement
  useEffect(() => {
    if (aoId && localData) {
      const newKey = computeDataKey(localData);
      if (newKey !== dataKey) {
        setDataKey(newKey);
        loadDocumentsState();
        setDocumentsLoaded(true);
      }
    }
  }, [aoId, localData]);

  // Synchroniser localData avec data prop
  useEffect(() => {
    if (data && !editingDoc && !addingToSection) {
      setLocalData(data);
    }
  }, [data, editingDoc, addingToSection]);

  const loadDocumentsState = async () => {
    // Gérer le cas où les données ont un tableau de lots
    const dataToUse = localData?.lots?.[0] || localData;
    
    const sections = [
      { id: 'env1_admin', enveloppe: 'enveloppe_1', section: 'dossier_administratif', listName: 'documents_requis' },
      { id: 'env1_tech', enveloppe: 'enveloppe_1', section: 'dossier_technique_qualification_env1', listName: 'documents_requis' },
      { id: 'env1_depot_physique', enveloppe: 'documentation_technique_depot_physique', section: 'root', listName: 'documents_concernes' },
      { id: 'env2', enveloppe: 'enveloppe_2', section: 'offre_financiere', listName: 'documents_requis' },
      { id: 'env3_methodo', enveloppe: 'enveloppe_3', section: 'offre_technique', listName: 'documents_requis' },
      { id: 'env3_equipe', enveloppe: 'enveloppe_3', section: 'equipe_projet', listName: 'documents_equipe' },
    ];

    const newDocuments: Record<string, DocumentState> = {};

    // 1. Charger les états "completed" depuis le JSON
    sections.forEach(({ id, enveloppe, section, listName }) => {
      let docsRequisList: any[] = [];
      
      // Cas spécial pour documentation_technique_depot_physique
      if (enveloppe === 'documentation_technique_depot_physique') {
        const depotData = dataToUse?.documentation_technique_depot_physique;
        docsRequisList = depotData?.[listName] || [];
      } else {
        const enveloppeData = dataToUse?.[enveloppe];
        const sectionData = enveloppeData?.[section];
        docsRequisList = sectionData?.[listName] || [];
      }

      docsRequisList.forEach((doc: any, index: number) => {
        const key = `${id}_${index}`;
        const isCompleted = doc.completed === true;
        
        if (isCompleted) {
          console.log(`✅ Document ${key} marked as CHECKED`);
        }
        
        newDocuments[key] = {
          checked: isCompleted,
          files: []
        };
      });
    });

    // 2. Charger les fichiers uploadés depuis le backend
    if (aoId) {
      try {
        const { data: result, error } = await api.documents.getUploadedFiles(aoId);
        if (error) {
          console.error('Erreur chargement fichiers:', error);
        } else if (result?.files) {
          for (const file of result.files) {
            // Mapper le nom de section backend vers l'ID frontend
            // file.sectionId peut être soit au format frontend (env1_admin) soit backend (dossier_administratif)
            let frontendSectionId = file.sectionId;
            
            // Si c'est au format backend (pas de "env" au début), le mapper
            if (!frontendSectionId.startsWith('env')) {
              frontendSectionId = mapSectionNameToId(file.sectionId);
            }
            
            const key = `${frontendSectionId}_${file.documentIndex || 0}`;
            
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
            // Ne pas forcer checked=true, garder l'état du JSON (completed)
          }
        }
      } catch (err) {
        console.error('Erreur chargement fichiers:', err);
      }
    }

    setDocuments(newDocuments);
  };

  // Gérer le cas où les données ont un tableau de lots
  const actualData = localData?.lots?.[0] || localData;
  const env1 = actualData?.enveloppe_1;
  const env2 = actualData?.enveloppe_2;
  const env3 = actualData?.enveloppe_3;

  const toggleEnvelope = (key: string) => {
    setExpandedEnvelopes(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getDocKey = (envelopeId: string, docIndex: number) => `${envelopeId}_${docIndex}`;

  // Fonction pour obtenir le chemin des documents selon la section
  const getDocumentsPath = (sectionId: string): string[] => {
    const paths: Record<string, string[]> = {
      'env1_admin': ['enveloppe_1', 'dossier_administratif', 'documents_requis'],
      'env1_tech': ['enveloppe_1', 'dossier_technique_qualification_env1', 'documents_requis'],
      'env1_depot_physique': ['documentation_technique_depot_physique', 'documents_concernes'],
      'env2': ['enveloppe_2', 'offre_financiere', 'documents_requis'],
      'env3_methodo': ['enveloppe_3', 'offre_technique', 'documents_requis'],
      'env3_equipe': ['enveloppe_3', 'equipe_projet', 'documents_equipe'],
    };
    return paths[sectionId] || [];
  };

  // Fonction pour obtenir les documents d'une section
  const getDocumentsFromSection = (sectionId: string): any[] => {
    const path = getDocumentsPath(sectionId);
    // Utiliser actualData qui gère le cas lots[0]
    let current: any = actualData;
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
    
    // Détecter si les données sont dans lots[0]
    const isInLots = newData?.lots && Array.isArray(newData.lots) && newData.lots.length > 0;
    let current = isInLots ? newData.lots[0] : newData;
    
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
      const backendSectionName = mapSectionIdToBackendName(sectionId);
      const { error } = await api.documents.addDocumentRequis(
        aoId,
        backendSectionName,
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
      const backendSectionName = mapSectionIdToBackendName(editingDoc.envelopeId);
      const { error } = await api.documents.updateDocumentRequis(
        aoId,
        backendSectionName,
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
      const backendSectionName = mapSectionIdToBackendName(sectionId);
      const { error } = await api.documents.deleteDocumentRequis(aoId, backendSectionName, index);
      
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

  // Extraire enveloppe et section depuis docKey (format: sectionId_docIndex)
  const parseDocKey = (docKey: string) => {
    const parts = docKey.split('_');
    const docIndex = parseInt(parts.pop() || '0', 10);
    const sectionId = parts.join('_');
    
    // Mapper sectionId vers le nom dans le JSON
    // Format frontend: env1_admin -> Format JSON: enveloppe_1.dossier_administratif
    let enveloppeNum = '1';
    let sectionName = '';
    
    if (sectionId.startsWith('env1_admin')) {
      enveloppeNum = '1';
      sectionName = 'dossier_administratif';
    } else if (sectionId.startsWith('env1_tech')) {
      enveloppeNum = '1';
      sectionName = 'dossier_technique_qualification_env1';
    } else if (sectionId.startsWith('env1_depot_physique')) {
      enveloppeNum = 'depot_physique';
      sectionName = 'documentation_technique_depot_physique';
    } else if (sectionId.startsWith('env2')) {
      enveloppeNum = '2';
      sectionName = 'offre_financiere';
    } else if (sectionId.startsWith('env3_methodo')) {
      enveloppeNum = '3';
      sectionName = 'offre_technique';
    } else if (sectionId.startsWith('env3_equipe')) {
      enveloppeNum = '3';
      sectionName = 'equipe_projet';
    } else {
      enveloppeNum = '1';
      sectionName = sectionId;
    }
    
    return { enveloppeNum, sectionName, docIndex, sectionId };
  };

  // Mapper le nom de section backend vers l'ID frontend
  const mapSectionNameToId = (sectionName: string): string => {
    const mapping: Record<string, string> = {
      'dossier_administratif': 'env1_admin',
      'dossier_technique_qualification_env1': 'env1_tech',
      'documentation_technique_depot_physique': 'env1_depot_physique',
      'offre_financiere': 'env2',
      'offre_technique': 'env3_methodo',
      'equipe_projet': 'env3_equipe',
    };
    return mapping[sectionName] || sectionName;
  };

  // Mapper l'ID frontend vers le nom de section backend
  const mapSectionIdToBackendName = (sectionId: string): string => {
    const mapping: Record<string, string> = {
      'env1_admin': 'dossier_administratif',
      'env1_tech': 'dossier_technique_qualification_env1',
      'env1_depot_physique': 'documentation_technique_depot_physique',
      'env2': 'offre_financiere',
      'env3_methodo': 'offre_technique',
      'env3_equipe': 'equipe_projet',
    };
    return mapping[sectionId] || sectionId;
  };

  const handleCheckDocument = async (docKey: string) => {
    const newCheckedState = !documents[docKey]?.checked;
    
    // Mettre à jour l'état local immédiatement
    setDocuments(prev => ({
      ...prev,
      [docKey]: {
        ...prev[docKey],
        checked: newCheckedState,
        files: prev[docKey]?.files || []
      }
    }));

    // Sauvegarder dans le backend si aoId est disponible
    if (aoId) {
      try {
        const { enveloppeNum, sectionName, docIndex } = parseDocKey(docKey);
        
        // Détecter si les données sont dans lots[0]
        const isInLots = localData?.lots && Array.isArray(localData.lots) && localData.lots.length > 0;
        const lotsPrefix = isInLots ? 'lots.0.' : '';
        
        // Construire le chemin vers le champ "completed" dans le JSON
        let path: string;
        
        if (enveloppeNum === 'depot_physique') {
          // Cas spécial pour documentation_technique_depot_physique
          path = `${lotsPrefix}documentation_technique_depot_physique.documents_concernes.${docIndex}.completed`;
        } else {
          // Déterminer le nom de la liste de documents selon la section
          const listName = sectionName === 'equipe_projet' ? 'documents_equipe' : 'documents_requis';
          // Format: lots.0.enveloppe_1.dossier_administratif.documents_requis.0.completed (si lots)
          // ou: enveloppe_1.dossier_administratif.documents_requis.0.completed (si pas lots)
          path = `${lotsPrefix}enveloppe_${enveloppeNum}.${sectionName}.${listName}.${docIndex}.completed`;
        }
        
        const { error } = await api.appelsOffres.updateJsonData(aoId, path, newCheckedState);
        
        if (error) {
          console.error('Erreur sauvegarde état document:', error);
          // Rollback en cas d'erreur
          setDocuments(prev => ({
            ...prev,
            [docKey]: {
              ...prev[docKey],
              checked: !newCheckedState,
              files: prev[docKey]?.files || []
            }
          }));
        } else {
          // Mettre à jour localData avec la nouvelle valeur
          setLocalData((prevData: any) => {
            if (!prevData) return prevData;
            
            const newData = JSON.parse(JSON.stringify(prevData)); // Deep clone
            
            // Détecter si les données sont dans lots[0]
            const dataTarget = newData?.lots && Array.isArray(newData.lots) && newData.lots.length > 0 
              ? newData.lots[0] 
              : newData;
            
            if (enveloppeNum === 'depot_physique') {
              // Cas spécial pour depot_physique
              if (!dataTarget.documentation_technique_depot_physique?.documents_concernes) return prevData;
              if (!dataTarget.documentation_technique_depot_physique.documents_concernes[docIndex]) return prevData;
              
              dataTarget.documentation_technique_depot_physique.documents_concernes[docIndex].completed = newCheckedState;
            } else {
              const enveloppeKey = `enveloppe_${enveloppeNum}`;
              const listName = sectionName === 'equipe_projet' ? 'documents_equipe' : 'documents_requis';
              
              if (!dataTarget[enveloppeKey]) return prevData;
              if (!dataTarget[enveloppeKey][sectionName]) return prevData;
              if (!dataTarget[enveloppeKey][sectionName][listName]) return prevData;
              if (!dataTarget[enveloppeKey][sectionName][listName][docIndex]) return prevData;
              
              dataTarget[enveloppeKey][sectionName][listName][docIndex].completed = newCheckedState;
            }
            
            return newData;
          });
        }
      } catch (err) {
        console.error('Erreur lors de la sauvegarde:', err);
        // Rollback
        setDocuments(prev => ({
          ...prev,
          [docKey]: {
            ...prev[docKey],
            checked: !newCheckedState,
            files: prev[docKey]?.files || []
          }
        }));
      }
    }
  };

  const handleUploadClick = (docKey: string) => {
    setActiveUploadDoc(docKey);
    fileInputRef.current?.click();
  };

  const processFiles = async (files: FileList, docKey: string) => {
    // Mode avec backend (si aoId présent)
    if (aoId) {
      const { enveloppeNum, docIndex, sectionId } = parseDocKey(docKey);
      
      for (const file of Array.from(files)) {
        try {
          const { data: result, error } = await api.documents.uploadFile(
            aoId,
            file,
            `enveloppe_${enveloppeNum}`,
            sectionId,  // Utiliser sectionId au format frontend (env1_admin) au lieu de sectionName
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
            
            // Ajouter le fichier sans forcer checked=true (l'utilisateur doit cocher manuellement)
            setDocuments(prev => ({
              ...prev,
              [docKey]: {
                checked: prev[docKey]?.checked || false,
                files: [...(prev[docKey]?.files || []), newFile]
              }
            }));
          }
        } catch (err) {
          console.error('Erreur upload:', err);
        }
      }
      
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
          checked: prev[docKey]?.checked || false,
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
    const { enveloppeNum, sectionName, docIndex } = parseDocKey(docKey);
    
    // Supprimer du backend si aoId présent
    if (aoId) {
      try {
        const { error } = await api.documents.deleteFile(aoId, fileId, sectionName, docIndex);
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
    setDocuments(prev => {
      const updatedFiles = prev[docKey]?.files.filter(f => f.id !== fileId) || [];
      const shouldBeChecked = updatedFiles.length > 0 ? prev[docKey]?.checked : false;
      
      return {
        ...prev,
        [docKey]: {
          checked: shouldBeChecked,
          files: updatedFiles
        }
      };
    });
    
    // Si plus de fichiers, décocher aussi dans le backend
    const remainingFiles = (documents[docKey]?.files.filter(f => f.id !== fileId) || []);
    if (aoId && remainingFiles.length === 0 && documents[docKey]?.checked) {
      // Si le document était coché et qu'il n'y a plus de fichiers, le décocher
      const listName = sectionName === 'equipe_projet' ? 'documents_equipe' : 'documents_requis';
      const path = `enveloppe_${enveloppeNum}.${sectionName}.${listName}.${docIndex}.completed`;
      await api.appelsOffres.updateJsonData(aoId, path, false);
    }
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
        if (key.startsWith(id + '_')) {
          const docState = documents[key];
          if (docState?.files && docState.files.length > 0) {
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
    // Tous les documents sont éliminatoires par défaut
    const docObligatoire = true;
    const docObservations = typeof doc === 'string' ? null : doc.observations;
    const docReference = typeof doc === 'string' ? null : doc.reference;
    // Applicabilité: "par_concurrent" = Commun, "par_lot" = Lot X
    const docApplicabilite = typeof doc === 'string' ? null : doc.applicabilite;

    const colorClasses: Record<string, string> = {
      blue: 'border-blue-300 bg-blue-50',
      purple: 'border-purple-300 bg-purple-50',
      indigo: 'border-indigo-300 bg-indigo-50',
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
                        {/* Badge TYPE: Commun ou Lot X */}
                        {docApplicabilite === 'par_concurrent' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 bg-purple-100 text-purple-700 text-xs font-semibold rounded-full border border-purple-200">
                            Commun
                          </span>
                        )}
                        {docApplicabilite === 'par_lot' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs font-semibold rounded-full border border-gray-300">
                            Lot {lotNumber}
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

  const renderDescription = (description?: string) => {
    if (!description) return null;
    // Expected format: "Lieu de dépôt : ... - Date limite : ..." or just one of them
    const match = description.match(/Lieu de dépôt\s*:\s*(.*?)\s*(?:-\s*Date limite\s*:\s*(.*))?$/);
    const place = match ? match[1].trim() : description;
    const date = match && match[2] ? match[2].trim() : null;

    return (
      <div className="mb-3 p-3 bg-gray-50 rounded border border-gray-200">
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <MapPin className="h-4 w-4 text-blue-600 mt-0.5" />
            <div>
              <div className="text-xs text-gray-500">Lieu de dépôt</div>
              <div className="text-sm font-semibold text-blue-800 break-words">{place}</div>
            </div>
          </div>

          {date && (
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-yellow-600 mt-0.5" />
              <div>
                <div className="text-xs text-gray-500">Date limite</div>
                <div className="text-sm font-semibold text-yellow-800">{date}</div>
              </div>
            </div>
          )}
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
      indigo: { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-700', icon: 'text-indigo-600' },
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

        {description && (
          <div className="px-4 py-3">
            {renderDescription(description)}
          </div>
        )}

        {isExpanded && (
          <div className="p-4 bg-white border-t ${config.border}">
            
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

  const renderEnvelope2Section = () => {
    const isExpanded = expandedEnvelopes['env2'];
    const docs = env2?.offre_financiere?.documents_requis || [];
    const stats = getCompletionStats('env2', docs);
    const totalPercentage = docs.length > 0 ? Math.round((stats.checked / docs.length) * 100) : 0;

    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div
          className="w-full bg-gradient-to-r from-emerald-600 to-emerald-700 px-5 py-4 flex items-center justify-between transition-all hover:opacity-95 cursor-pointer"
          role="button"
          tabIndex={0}
          onClick={() => toggleEnvelope('env2')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleEnvelope('env2');
            }
          }}
        >
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-emerald-500/20 backdrop-blur-sm rounded-lg">
              <Package className="h-5 w-5 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-bold text-white">Enveloppe 2</h3>
              <p className="text-sm text-white/80">Offre Financière</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2">
              <div className="text-right">
                <p className="text-sm font-bold text-white">{stats.checked}/{docs.length}</p>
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
                exportEnvelopeToZip('Enveloppe_2_Offre_Financiere', ['env2']);
              }}
              disabled={isExporting === 'Enveloppe_2_Offre_Financiere'}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50"
              title="Exporter en ZIP"
            >
              {isExporting === 'Enveloppe_2_Offre_Financiere' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              ZIP
            </button>

            <div
              className="p-1.5 bg-white/10 rounded-lg"
              onClick={(e) => {
                e.stopPropagation();
                toggleEnvelope('env2');
              }}
            >
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-white" />
              ) : (
                <ChevronRight className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="p-5 space-y-4 animate-fadeIn max-h-[600px] overflow-y-auto">
            {renderSubSection(
              'env2',
              'Documents de l\'offre financière',
              'emerald',
              docs
            )}
          </div>
        )}
      </div>
    );
  };

  const renderEnvelope1Section = () => {
    const isExpanded = expandedEnvelopes['env1'];
    // Toujours afficher les sections même si env1 est undefined (tableaux vides par défaut)
    const adminDocs = env1?.dossier_administratif?.documents_requis ?? [];
    const techDocs = env1?.dossier_technique_qualification_env1?.documents_requis ?? [];
    const depotPhysiqueDocs = actualData?.documentation_technique_depot_physique?.requis 
      ? (actualData?.documentation_technique_depot_physique?.documents_concernes || [])
      : [];
    
    const adminStats = getCompletionStats('env1_admin', adminDocs);
    const techStats = getCompletionStats('env1_tech', techDocs);
    const depotPhysiqueStats = depotPhysiqueDocs.length > 0 
      ? getCompletionStats('env1_depot_physique', depotPhysiqueDocs)
      : { checked: 0, total: 0 };
    
    const totalDocs = adminDocs.length + techDocs.length + depotPhysiqueDocs.length;
    const totalChecked = adminStats.checked + techStats.checked + depotPhysiqueStats.checked;
    const totalPercentage = totalDocs > 0 ? Math.round((totalChecked / totalDocs) * 100) : 0;

    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-4 flex items-center justify-between transition-all hover:opacity-95 cursor-pointer"
          role="button"
          tabIndex={0}
          onClick={() => toggleEnvelope('env1')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleEnvelope('env1');
            }
          }}
        >
          <div className="flex items-center gap-4">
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
                const sections = ['env1_admin', 'env1_tech'];
                if (actualData?.documentation_technique_depot_physique?.requis) {
                  sections.push('env1_depot_physique');
                }
                exportEnvelopeToZip('Enveloppe_1_Administratif_Technique', sections);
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

            <div
              className="p-1.5 bg-white/10 rounded-lg"
              onClick={(e) => {
                e.stopPropagation();
                toggleEnvelope('env1');
              }}
            >
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-white" />
              ) : (
                <ChevronRight className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="p-5 space-y-4 animate-fadeIn max-h-[600px] overflow-y-auto">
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
            {actualData?.documentation_technique_depot_physique?.requis && renderSubSection(
              'env1_depot_physique',
              'Documentation technique - Dépôt physique',
              'indigo',
              actualData?.documentation_technique_depot_physique?.documents_concernes || [],
              actualData?.documentation_technique_depot_physique?.lieu_depot
                ? `Lieu de dépôt : ${actualData?.documentation_technique_depot_physique?.lieu_depot}${actualData?.documentation_technique_depot_physique?.date_limite_depot ? ` - Date limite : ${actualData?.documentation_technique_depot_physique?.date_limite_depot}` : ''}`
                : undefined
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
          role="button"
          tabIndex={0}
          onClick={() => toggleEnvelope('env3')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleEnvelope('env3');
            }
          }}
        >
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-amber-500/20 backdrop-blur-sm rounded-lg">
              <Package className="h-5 w-5 text-white" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-bold text-white">Enveloppe 3</h3>
              <p className="text-sm text-white/80">Offre Technique & Équipe Projet</p>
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

            <div
              className="p-1.5 bg-white/10 rounded-lg"
              onClick={(e) => {
                e.stopPropagation();
                toggleEnvelope('env3');
              }}
            >
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-white" />
              ) : (
                <ChevronRight className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="p-5 space-y-4 animate-fadeIn max-h-[600px] overflow-y-auto">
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
      {renderEnvelope2Section()}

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