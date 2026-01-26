
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Building2, 
  Calendar, 
  Clock, 
  Coins, 
  FileBox, 
  Briefcase, 
  ShieldAlert, 
  MapPin, 
  Users,
  HardHat,
  Gavel,
  ArrowLeft,
  Calculator,
  FileText,
  Download,
  Trash2
} from 'lucide-react';
import { EnvelopeCard, EnvelopeSection } from './EnvelopeCard';
import { StatCard } from './StatCard';
import { LotSelector } from './LotSelector';
import { OriginalDocuments } from './OriginalDocuments';
import { ImportantNotes } from './ImportantNotes';
import { AOData, DocumentRequis, ProfilExige, Lot, StatutAO } from '../types';
import { aoService } from '../services/api';
import { useAOPermissions } from '../hooks/usePermissions';

interface AODetailProps {
  data: AOData;
  onBack: () => void;
  onUpdate: (ao: AOData) => void;
  onUpdateLocal?: (ao: AOData) => void;
}

interface AggregatedProfile extends ProfilExige {
  lotsDistribution: { lotNum: string | number; count: number }[];
}

export const AODetail: React.FC<AODetailProps> = ({ data, onBack, onUpdate, onUpdateLocal }) => {
  // Récupérer les permissions de l'utilisateur pour cet AO
  const {
    canEdit,
    loading: permissionsLoading
  } = useAOPermissions(data.id);

  // Gérer le cas du lot unique : créer un lot virtuel si data.lots est vide
  const effectiveLots = useMemo(() => {
    if (!data.lots || data.lots.length === 0) {
      // Créer un lot virtuel "Unique" avec les enveloppes du niveau racine
      return [{
        numero_lot: 'Unique',
        intitule_lot: 'Lot Unique',
        objet_specifique: data.informations_generales?.objet || '',
        budget_previsionnel: 0,
        enveloppe_1: data.enveloppe_1,
        enveloppe_2: data.enveloppe_2,
        enveloppe_3: data.enveloppe_3,
        criteres_jugement: data.criteres_jugement,
        documentation_technique_depot_physique: data.documentation_technique_depot_physique,
        equipe_requise: data.equipe_requise,
        delais: data.delais,
        conditions_financieres: data.conditions_financieres,
        visite_lieux: data.visite_lieux
      } as Lot];
    }
    return data.lots;
  }, [data]);

  // Initialiser selectedIndices depuis le backend (ui_state) - priorité à la DB pour synchro entre utilisateurs
  const [selectedIndices, setSelectedIndices] = useState<number[]>(() => {
    // Initialisation: priorité au backend pour que tous les utilisateurs voient la même chose
    const backendSelected = data.ui_state?.selectedLots;
    if (Array.isArray(backendSelected) && backendSelected.length > 0) {
      return backendSelected.filter((idx: number) => idx >= 0 && idx < (data.lots?.length || 1));
    }
    return [0];
  });

  // Référence pour éviter de sauvegarder lors du premier rendu (initialisation)
  const isInitialMount = React.useRef(true);
  const lastSavedSelection = React.useRef<string>(JSON.stringify(selectedIndices));
  const debounceTimer = React.useRef<NodeJS.Timeout | null>(null);

  // Mettre à jour si les données du backend changent (ex: rafraîchissement)
  useEffect(() => {
    const backendSelected = data.ui_state?.selectedLots;
    if (Array.isArray(backendSelected) && backendSelected.length > 0) {
      const valid = backendSelected.filter((idx: number) => idx >= 0 && idx < effectiveLots.length);
      if (valid.length > 0) {
        const newSelectionStr = JSON.stringify(valid);
        // Ne mettre à jour que si la sélection backend est différente
        if (newSelectionStr !== JSON.stringify(selectedIndices)) {
          setSelectedIndices(valid);
          lastSavedSelection.current = newSelectionStr;
        }
      }
    }
  }, [data.ui_state?.selectedLots, effectiveLots.length]);

  // Sauvegarder la sélection des lots en DB avec debounce (500ms)
  useEffect(() => {
    // Ne pas sauvegarder au premier rendu
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const currentSelectionStr = JSON.stringify(selectedIndices);
    
    // Ne sauvegarder que si la sélection a vraiment changé
    if (data.id && currentSelectionStr !== lastSavedSelection.current) {
      // Annuler le timer précédent si l'utilisateur clique rapidement
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      
      // Attendre 500ms avant de sauvegarder (regroupe les clics rapides)
      debounceTimer.current = setTimeout(() => {
        lastSavedSelection.current = currentSelectionStr;
        
        // Sauvegarder en DB pour synchroniser entre tous les utilisateurs
        // Seulement si l'utilisateur a la permission d'édition
        if (canEdit) {
          aoService.updateJsonPath(data.id!, 'ui_state.selectedLots', selectedIndices).catch((err) => {
            console.warn('Erreur sauvegarde sélection lots:', err);
          });
        }
      }, 500);
    }

    // Cleanup: annuler le timer si le composant est démonté
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [data.id, selectedIndices]);
  
  const handleToggleLot = (index: number) => {
    setSelectedIndices(prev => {
      if (prev.includes(index)) {
        const newVal = prev.filter(i => i !== index);
        return newVal;
      } else {
        return [...prev, index].sort((a, b) => a - b);
      }
    });
  };

  const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value as StatutAO;
    // Mise à jour optimiste de l'interface d'abord
    const updatedAO = {
      ...data,
      suivi_interne: {
        ...data.suivi_interne,
        status_metier: newStatus
      }
    };
    // Utiliser updateLocal si disponible (ne call pas le backend)
    if (onUpdateLocal) {
      onUpdateLocal(updatedAO);
    } else {
      onUpdate(updatedAO);
    }
    // Sauvegarde dans le backend via updateJsonPath (ciblé)
    try {
      if (data.id) {
        await aoService.updateJsonPath(data.id, 'suivi_interne.status_metier', newStatus);
        console.log('Statut métier sauvegardé:', newStatus);
        // Recharger la page après patch
        window.location.reload();
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du statut:', error);
      alert('Erreur lors de la sauvegarde du statut métier');
    }
  };

  const handleDeleteAO = async () => {
    if (!data.id) return;
    
    const confirmed = window.confirm(
      `Êtes-vous sûr de vouloir supprimer cet appel d'offres ?\n\nNumero: ${data.informations_generales?.numero_ao || 'N/A'}\nClient: ${data.informations_generales?.client || 'N/A'}\n\nCette action est irréversible.`
    );
    
    if (confirmed) {
      try {
        await aoService.delete(data.id);
        alert('Appel d\'offres supprimé avec succès');
        onBack(); // Retour au dashboard
      } catch (error: any) {
        if (error?.status === 403) {
          alert('⛔ Accès refusé\n\nSeuls les administrateurs peuvent supprimer des appels d\'offres.');
        } else {
          alert('Erreur lors de la suppression: ' + (error?.message || 'Erreur inconnue'));
        }
        console.error(error);
      }
    }
  };

  const handleUploadDocument = async (
    files: File[], 
    docName: string, 
    enveloppe: string = 'env1', 
    sectionId: string = 'env1_admin', 
    documentIndex: number = 0
  ) => {
      if (!data.id) {
          alert("Erreur : Impossible de téléverser (ID manquant)");
          return;
      }
      // Upload tous les fichiers (la fonction api gère maintenant File[])
      const results = await aoService.uploadDocument(data.id, files, enveloppe, sectionId, documentIndex);
      
      // Mettre à jour localement _uploaded_files pour éviter de recharger tout l'AO
      const uploadKey = `${sectionId}_${documentIndex}`;
      const newUploadedFiles = { ...(data._uploaded_files || {}) };
      if (!newUploadedFiles[uploadKey]) {
        newUploadedFiles[uploadKey] = [];
      }
      
      // Ajouter tous les fichiers uploadés
      for (const result of results) {
        newUploadedFiles[uploadKey].push({
          id: result.id,
          name: result.name,
          size: 0,
          type: '',
          url: result.url,
          uploadedAt: new Date().toISOString(),
          enveloppe,
          sectionId,
          documentIndex
        });
      }
      
      // Mettre à jour les données de l'AO
      onUpdate({ ...data, _uploaded_files: newUploadedFiles });
  };

  const handleDeleteFile = async (
    fileId: string,
    sectionId: string,
    documentIndex: number
  ) => {
    if (!data.id) {
      alert("Erreur : Impossible de supprimer (ID manquant)");
      return;
    }
    
    // Appeler l'API pour supprimer le fichier
    await aoService.deleteUploadedFile(data.id, fileId, sectionId, documentIndex);
    
    // Mettre à jour localement _uploaded_files
    const uploadKey = `${sectionId}_${documentIndex}`;
    const newUploadedFiles = { ...(data._uploaded_files || {}) };
    
    if (newUploadedFiles[uploadKey]) {
      newUploadedFiles[uploadKey] = newUploadedFiles[uploadKey].filter(
        f => f.id !== fileId
      );
      // Supprimer la clé si plus de fichiers
      if (newUploadedFiles[uploadKey].length === 0) {
        delete newUploadedFiles[uploadKey];
      }
    }
    
    // Mettre à jour les données de l'AO
    onUpdate({ ...data, _uploaded_files: newUploadedFiles });
  };

  const handleDocumentDeleted = async (sectionId: string, index: number) => {
    if (!data.id) return;
    
    // Recharger les données de l'AO depuis le backend pour avoir l'état à jour
    const updatedAO = await aoService.getById(data.id);
    onUpdate(updatedAO);
  };

  const selectedLots = useMemo(() => {
    return selectedIndices.map(idx => effectiveLots[idx]).filter(Boolean);
  }, [selectedIndices, effectiveLots]);

  const renderFinancialData = (type: 'budget' | 'caution') => {
    if (selectedLots.length === 0) return '-';

    if (selectedLots.length === 1) {
      const lot = selectedLots[0];
      const val = type === 'budget' 
         ? lot.budget_previsionnel 
         : lot.conditions_financieres?.cautionnement_provisoire?.montant;
      
      if (val === null || val === undefined) return '-';
      
      if (type === 'budget' && val >= 1000000) {
        return `${(val/1000000).toFixed(2)} M `;
      }
      return `${val.toLocaleString()} `;
    }

    return (
      <div className="flex flex-col gap-1.5 mt-1">
        {selectedLots.map(lot => {
          const rawVal = type === 'budget' 
             ? lot.budget_previsionnel 
             : lot.conditions_financieres?.cautionnement_provisoire?.montant;
          
          const label = lot.numero_lot === 'Unique' ? 'Unique' : `Lot ${lot.numero_lot}`;
          
          let formattedVal = '-';
          if (rawVal !== null && rawVal !== undefined) {
             // Si c'est déjà un string formaté, l'afficher tel quel
             if (typeof rawVal === 'string') {
                formattedVal = rawVal;
             } else {
                // Si c'est un nombre, le formater
                const val = Number(rawVal);
                if (!isNaN(val)) {
                   if (type === 'budget') {
                      formattedVal = val >= 1000000 
                        ? `${(val/1000000).toFixed(2)} M` 
                        : `${(val/1000).toFixed(0)} k`;
                   } else {
                      formattedVal = `${(val/1000).toFixed(0)} k`;
                   }
                }
             }
          }

          return (
            <div key={lot.numero_lot} className="flex justify-between items-center text-sm font-normal border-b border-gray-100 last:border-0 pb-1">
               <span className="text-gray-500 font-medium text-xs">{label}:</span>
               <span className="text-gray-900 font-semibold text-xs">{formattedVal}</span>
            </div>
          );
        })}
      </div>
    );
  };
  
  const renderDelayData = () => {
    if (selectedLots.length === 0) return '-';
    if (selectedLots.length === 1) {
      const delai = selectedLots[0].delais?.delai_execution;
      if (!delai) return '-';
      
      // Si le texte est long (> 30 caractères), le retourner tel quel pour wrapping
      return (
        <span className="text-sm leading-tight">
          {delai}
        </span>
      );
    }
    return (
      <div className="flex flex-col gap-1.5 mt-1">
        {selectedLots.map(lot => {
          const val = lot.delais?.delai_execution || '-';
          const label = lot.numero_lot === 'Unique' ? 'Unique' : `Lot ${lot.numero_lot}`;
          return (
            <div key={lot.numero_lot} className="flex flex-col gap-0.5 text-sm font-normal border-b border-gray-100 last:border-0 pb-1">
               <span className="text-gray-500 font-medium text-xs">{label}:</span>
               <span className="text-gray-900 font-semibold text-xs leading-tight">{val}</span>
            </div>
          );
        })}
      </div>
    );
  };

  const getDateLimiteDisplay = () => {
    const dateStr = data.informations_generales?.dates?.ouverture_plis?.date;
    const heureStr = data.informations_generales?.dates?.ouverture_plis?.heure;
    const statusMetier = data.suivi_interne?.status_metier;
    
    if (!dateStr) return { value: 'N/A', subValue: '', urgent: false, className: '', status: 'normal' };
    
    const dateLimite = new Date(dateStr);
    const now = new Date();
    const diffTime = dateLimite.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const isPassed = diffDays < 0;
    
    // Si Approuvé ou perdu, affichage spécifique
    if (statusMetier === 'gagne') {
      return {
        value: dateStr,
        subValue: '✓ Marché Approuvé',
        urgent: false,
        className: 'bg-green-50 border-green-200',
        textClassName: 'text-green-700',
        labelClassName: 'text-green-600',
        status: 'won'
      };
    }
    
    if (statusMetier === 'Non Attribué') {
      return {
        value: dateStr,
        subValue: '✕ Marché Non Attribué',
        urgent: false,
        className: 'bg-gray-100 border-gray-300',
        textClassName: 'text-gray-600',
        labelClassName: 'text-gray-500',
        status: 'lost'
      };
    }
    
    // Si date dépassée
    if (isPassed) {
      return {
        value: dateStr,
        subValue: `⚠️ Dépassée depuis ${Math.abs(diffDays)}j`,
        urgent: false,
        className: 'bg-red-100 border-red-300',
        textClassName: 'text-red-800',
        labelClassName: 'text-red-700',
        status: 'expired'
      };
    }
    
    // Date valide - urgence si < 15 jours
    return {
      value: dateStr,
      subValue: heureStr || '',
      urgent: diffDays < 15,
      className: '',
      status: 'normal'
    };
  };

  const daysRemaining = () => {
    const dateOuvertureRaw = data.informations_generales?.dates?.ouverture_plis?.date;
    if (!dateOuvertureRaw) return 'N/A';

    // Try to parse common formats robustly:
    // - ISO parsable strings (YYYY-MM-DD...)
    // - French format: DD/MM/YYYY optionally with "à HH" or "HH:MM"
    const tryParse = (s: string): Date | null => {
      const iso = new Date(s);
      if (!isNaN(iso.getTime())) return iso;

      // Match patterns like "27/01/2026" or "26/01/2026 à 16 heures" or "26/01/2026 16:00"
      const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[^\d]*(\d{1,2})(?::(\d{2}))?)?/);
      if (m) {
        const day = parseInt(m[1], 10);
        const month = parseInt(m[2], 10) - 1;
        const year = parseInt(m[3], 10);
        const hour = m[4] ? parseInt(m[4], 10) : 0;
        const minute = m[5] ? parseInt(m[5], 10) : 0;
        return new Date(year, month, day, hour, minute);
      }

      return null;
    };

    const target = tryParse(String(dateOuvertureRaw));
    if (!target) return 'N/A';

    const today = new Date();
    const diffTime = target.getTime() - today.getTime();
    if (isNaN(diffTime)) return 'N/A';
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };
  const remaining = daysRemaining();

  const organizeDocsByStructure = (
    docGetter: (lot: Lot) => DocumentRequis[],
    baseTitle: string,
    sectionKey: string
  ): EnvelopeSection[] => {
    // Fusion des documents de tous les lots sélectionnés
    const aggregatedDocs: DocumentRequis[] = [];
    const seenIds = new Set<string>();

    selectedLots.forEach((lot, lotArrayIndex) => {
      // Trouver l'index du lot dans effectiveLots (pas dans selectedLots)
      const lotIndex = effectiveLots.findIndex(l => l.numero_lot === lot.numero_lot);
      const docs = docGetter(lot);
      if (docs && docs.length > 0) {
        docs.forEach((doc, originalIndex) => {
            // Dédoublonnage basé sur l'ID pour ne pas répéter les documents communs
            // (Les documents spécifiques Lot ont des IDs différents ou des scopes différents)
            if (doc.id && seenIds.has(doc.id)) {
                return;
            }
            if (doc.id) seenIds.add(doc.id);
            // Ajouter le numéro de lot et les indices pour la suppression
            aggregatedDocs.push({
              ...doc,
              lotNumber: lot.numero_lot,
              originalIndex, // Index dans le lot original
              lotIndex: lotIndex >= 0 ? lotIndex : 0 // Index du lot dans effectiveLots
            });
        });
      }
    });

    if (aggregatedDocs.length === 0) return [];

    return [{
      title: baseTitle,
      documents: aggregatedDocs,
      description: selectedLots.length === 1 ? selectedLots[0].intitule_lot : undefined,
      sectionKey
    }];
  };

  // Reconstitution des Enveloppes complètes

  // Enveloppe 1 : Admin + Qualif + Physique
  const env1SubSections = useMemo(() => {
    const adminDocs = organizeDocsByStructure(
      (lot) => lot.enveloppe_1?.dossier_administratif?.documents_requis || [],
      "Dossier Administratif",
      'env1_admin'
    );
    
    // Le dossier technique de qualification doit toujours apparaître, même s'il est vide
    const techniqueDocs = organizeDocsByStructure(
      (lot) => lot.enveloppe_1?.dossier_technique_qualification_env1?.documents_requis || [],
      "Dossier Technique de Qualification",
      'env1_tech'
    );
    
    // Forcer l'affichage du dossier technique même s'il est vide
    if (techniqueDocs.length === 0) {
      techniqueDocs.push({
        title: "Dossier Technique de Qualification",
        documents: [],
        sectionKey: 'env1_tech'
      });
    }

    let physSection: EnvelopeSection | null = null;
    const relevantLotsForPhysical = selectedLots.filter(l => l.documentation_technique_depot_physique?.requis);
    if (relevantLotsForPhysical.length > 0) {
       const physDocs: DocumentRequis[] = [];
       const seenPhys = new Set<string>();
       relevantLotsForPhysical.forEach(lot => {
          const docsConcernes = lot.documentation_technique_depot_physique?.documents_concernes || [];
            docsConcernes.forEach((d: any) => {
              const key = d.nom;
              if (!seenPhys.has(key)) {
                seenPhys.add(key);
                physDocs.push({
                  id: `phys_${Math.random()}`,
                  scope: 'GLOBAL',
                  document: d.nom,
                  exigence_descriptive: d.exigence_descriptive,
                  applicabilite: 'Commun',
                  eliminatoire: true, // Toujours éliminatoire pour dépôt physique
                  reference: d.reference,
                  lotNumber: lot.numero_lot
                });
              }
            });
       });
       if (physDocs.length > 0) {
          const places = Array.from(new Set(relevantLotsForPhysical.map(l => l.documentation_technique_depot_physique?.lieu_depot).filter(Boolean))).join(' / ');
            physSection = {
              title: "Dépôt Physique (Échantillons / Prospectus)",
              documents: physDocs,
              sectionKey: 'documentation_technique_depot_physique',
              description: (
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                   <div className="flex items-center gap-2 font-medium text-amber-800">
                      <MapPin className="w-4 h-4" /> {places}
                   </div>
                </div>
              )
          };
       }
    }

    const sections = [...adminDocs, ...techniqueDocs];
    if (physSection) sections.push(physSection);
    return sections;
  }, [selectedLots]);

  // Enveloppe 2 : Financier
  const env2SubSections = useMemo(() => 
    organizeDocsByStructure(
      (lot) => lot.enveloppe_2?.offre_financiere?.documents_requis || [],
      "Documents Financiers & Engagement",
      'env2'
    ),
  [selectedLots]);

  // Enveloppe 3 : Technique
  const env3SubSections = useMemo(() => 
    organizeDocsByStructure(
      (lot) => lot.enveloppe_3?.offre_technique?.documents_requis || [],
      "Mémoire Technique & Méthodologie",
      'env3_methodo'
    ),
  [selectedLots]);

  const aggregatedTeam = useMemo(() => {
    const teamMap = new Map<string, AggregatedProfile>();
    selectedLots.forEach(lot => {
      const profils = lot.enveloppe_3?.equipe_projet?.profils_exiges || [];
      profils.forEach(profil => {
        if (!profil.profil) return;
        const key = profil.profil; 
        if (!teamMap.has(key)) {
             teamMap.set(key, { ...profil, nombre: 0, lotsDistribution: [] });
        }
        const existing = teamMap.get(key)!;
        existing.nombre = (existing.nombre || 0) + (profil.nombre || 0);
        existing.lotsDistribution.push({
            lotNum: lot.numero_lot || 'Unique',
            count: profil.nombre || 0
        });
      });
    });
    return Array.from(teamMap.values());
  }, [selectedLots]);

  const getStatusColor = (status: StatutAO) => {
    switch (status) {
      case 'Nouveau': return 'text-blue-700 bg-blue-50';
      case 'en_cours': return 'text-amber-700 bg-amber-50';
      case 'depose': return 'text-emerald-700 bg-emerald-50';
      case 'Attribué':
        return 'text-purple-700 bg-purple-50';
      case 'gagne': return 'text-green-700 bg-green-50';
      case 'Non Attribué': return 'text-red-700 bg-red-50';
      default: return 'text-gray-700 bg-gray-50';
    }
  };

  return (
    <div>
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button 
                onClick={onBack}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600 flex items-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="hidden sm:inline text-sm font-medium">Retour</span>
              </button>
              <div className="flex items-center gap-3 border-l pl-4 border-gray-200">
                <div className="bg-blue-600 p-2 rounded-lg">
                   <Building2 className="w-5 h-5 text-white" />
                </div>
                <div className="max-w-[200px] sm:max-w-md">
                   <h1 
                     className="text-lg font-bold text-gray-900 leading-none truncate"
                     title={data.informations_generales?.numero_ao || 'N/A'}
                   >
                     {data.informations_generales?.numero_ao || 'N/A'}
                   </h1>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {canEdit && (
                <div className="hidden md:block">
                  <select 
                    value={data.suivi_interne?.status_metier || 'Nouveau'}
                    onChange={handleStatusChange}
                    className={`
                      block w-full pl-3 pr-8 py-1.5 text-sm font-bold border-none rounded-full focus:ring-2 focus:ring-blue-500 cursor-pointer
                      ${getStatusColor(data.suivi_interne?.status_metier || 'Nouveau')}
                    `}
                  >
                    <option value="Nouveau">Nouveau</option>
                    <option value="en_cours">En préparation</option>
                    <option value="depose">Déposé</option>
                    <option value="Attribué">Attribué</option>
                    <option value="gagne">Approuvé</option>
                    <option value="Non Attribué">Non Attribué</option>
                  </select>
                </div>
              )}

              {/* Note: Le bouton supprimer nécessite généralement des droits admin complets */}
              {canEdit && (
                <button
                  onClick={handleDeleteAO}
                  className="p-2 hover:bg-red-50 rounded-lg transition-colors text-red-600 flex items-center gap-2 border border-red-200 hover:border-red-300"
                  title="Supprimer l'appel d'offres"
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="hidden sm:inline text-sm font-medium">Supprimer</span>
                </button>
              )}

              <div className="hidden md:flex items-center gap-4 border-l border-gray-200 pl-4">
                {(() => {
                  const isNumber = typeof remaining === 'number' && !isNaN(remaining as any);
                  const isUrgent = isNumber && remaining < 10 && remaining >= 0;
                  const isExpired = isNumber && remaining < 0;
                  const chipClass = isExpired || isUrgent ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800';
                  const label = isNumber ? (isExpired ? 'dépassé' : `${remaining} jours restants`) : 'N/A';
                  return (
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${chipClass}`}>
                      {label}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <div className="mb-8">
           <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
             <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
               <div className="flex-1 min-w-0">
                 <div className="mb-2">
                    <div className="flex items-center gap-2 text-blue-600 text-sm font-semibold uppercase tracking-wide">
                      {data.informations_generales?.client || 'Client inconnu'}
                    </div>
                    {data.informations_generales?.maitre_ouvrage_delegue && (
                      <div className="mt-1 flex items-center gap-2 text-gray-500 text-xs flex-wrap">
                         <span className="bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded text-[10px] font-bold text-gray-600">MO Délégué</span>
                         <span className="font-medium uppercase tracking-wide">{data.informations_generales.maitre_ouvrage_delegue}</span>
                      </div>
                    )}
                 </div>
                 <h2 className="text-2xl font-bold text-gray-900 mb-3 leading-tight">
                   {data.informations_generales?.objet || 'Sans titre'}
                 </h2>
                 <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                    <span className="flex items-center gap-1">
                      <Gavel className="w-4 h-4 flex-shrink-0" />
                      <span>{data.informations_generales?.mode_passation || 'N/A'}</span>
                    </span>
                    <span className="hidden md:inline text-gray-300">|</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-4 h-4 flex-shrink-0" />
                      <span>{data.informations_generales?.secteur_activite || 'N/A'}</span>
                    </span>
                 </div>
               </div>
               
               {/* Stat cards moved to bottom of the page for better layout (see user request) */}
             </div>
             
              {/* Stat cards: affichage en bas de la page */}
              <div className="mt-8">
                <div className="max-w-7xl mx-auto px-0">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full">
                    {(() => {
                      const dateLimiteInfo = getDateLimiteDisplay();
                      return (
                        <StatCard 
                          label="Date Limite" 
                          value={dateLimiteInfo.value}
                          subValue={dateLimiteInfo.subValue}
                          icon={Calendar}
                          urgent={dateLimiteInfo.urgent}
                          className={dateLimiteInfo.className}
                          textClassName={dateLimiteInfo.textClassName}
                          labelClassName={dateLimiteInfo.labelClassName}
                        />
                      );
                    })()}
                    <StatCard 
                      label="Cautions" 
                      value={renderFinancialData('caution')}
                      icon={ShieldAlert}
                    />
                    <StatCard 
                      label="Budgets" 
                      value={renderFinancialData('budget')}
                      icon={Calculator}
                    />
                    <StatCard 
                      label="Délai Exéc." 
                      value={renderDelayData()}
                      icon={Clock}
                    />
                  </div>
                </div>
              </div>


           </div>
        </div>

        <LotSelector 
          lots={effectiveLots}
          selectedIndices={selectedIndices}
          onToggle={handleToggleLot}
        />

        {/* Section Notes Importantes - Affichée en haut pour visibilité maximale */}
        <ImportantNotes />

        {selectedIndices.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
            <FileBox className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-gray-900">Aucun lot sélectionné</h3>
            <p className="text-gray-500">Veuillez sélectionner au moins un lot ci-dessus pour voir les documents requis.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-3">
              <div className="bg-gradient-to-r from-gray-50 to-white p-4 rounded-xl border border-gray-200 mb-6">
                 <div className="flex items-center justify-between">
                   <div className="flex items-center gap-3">
                     <div className="bg-blue-600 p-2.5 rounded-lg">
                       <FileBox className="w-5 h-5 text-white" />
                     </div>
                     <div>
                       <h3 className="text-xl font-bold text-gray-900">
                         Dossiers Requis
                       </h3>
                       <p className="text-xs text-gray-500 mt-0.5">
                         Documents structurés par enveloppe
                       </p>
                     </div>
                   </div>
                   <div className="hidden sm:flex items-center gap-2 text-xs">
                     <span className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg font-semibold border border-blue-100">
                       {selectedLots.length} lot{selectedLots.length > 1 ? 's' : ''} sélectionné{selectedLots.length > 1 ? 's' : ''}
                     </span>
                   </div>
                 </div>
              </div>

              <EnvelopeCard 
                title="Enveloppe N°1"
                subtitle="Dossier de Candidature (Administratif, Technique & Dépôt Physique)"
                colorClass="bg-gradient-to-r from-blue-600 to-blue-700"
                icon={Building2}
                isOpenDefault={true}
                subSections={env1SubSections}
                aoId={data.id}
                enveloppe="env1"
                docStatusMap={data.ui_state?.docStatus}
                docOverridesMap={data.ui_state?.docOverrides}
                addedDocsMap={data.ui_state?.addedDocs}
                uploadedFilesMap={data._uploaded_files}
                onUploadDocument={handleUploadDocument}
                onDeleteFile={handleDeleteFile}
                onDocumentDeleted={handleDocumentDeleted}
                canEdit={canEdit}
                canUpload={canEdit}
                canDelete={canEdit}
              />

              <EnvelopeCard 
                title="Enveloppe N°2"
                subtitle="Offre Financière (Engagement & Prix par Lot)"
                colorClass="bg-gradient-to-r from-emerald-600 to-emerald-700"
                icon={Coins}
                subSections={env2SubSections}
                aoId={data.id}
                enveloppe="env2"
                docStatusMap={data.ui_state?.docStatus}
                docOverridesMap={data.ui_state?.docOverrides}
                addedDocsMap={data.ui_state?.addedDocs}
                uploadedFilesMap={data._uploaded_files}
                onUploadDocument={handleUploadDocument}
                onDeleteFile={handleDeleteFile}
                onDocumentDeleted={handleDocumentDeleted}
                canEdit={canEdit}
                canUpload={canEdit}
                canDelete={canEdit}
              />

              <EnvelopeCard 
                title="Enveloppe N°3"
                subtitle="Offre Technique (Méthodologie, Moyens & Planning)"
                colorClass="bg-gradient-to-r from-amber-500 to-amber-600"
                icon={HardHat}
                subSections={env3SubSections}
                aoId={data.id}
                enveloppe="env3"
                docStatusMap={data.ui_state?.docStatus}
                docOverridesMap={data.ui_state?.docOverrides}
                addedDocsMap={data.ui_state?.addedDocs}
                uploadedFilesMap={data._uploaded_files}
                onUploadDocument={handleUploadDocument}
                onDeleteFile={handleDeleteFile}
                onDocumentDeleted={handleDocumentDeleted}
                canEdit={canEdit}
                canUpload={canEdit}
                canDelete={canEdit}
              />
              
              {/* Équipe Cumulée déplacée sous les enveloppes */}
              <div className="mt-4 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                 <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                   <Users className="w-5 h-5 text-purple-600" />
                   <h3 className="font-bold text-gray-900">Équipe Cumulée</h3>
                 </div>
                 <div className="p-4">
                   <div className="space-y-6">
                     {aggregatedTeam.map((profil, idx) => (
                       <div key={idx} className="relative">
                          <div className="flex items-start gap-3 mb-2">
                            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center font-bold text-purple-600 shrink-0">
                              {profil.nombre === null || profil.nombre === undefined ? 'NaN' : profil.nombre}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900 text-sm">{profil.profil}</p>
                              <p className="text-xs text-gray-500 mt-0.5">
                                {profil.experience} exp. • {profil.formation}
                              </p>
                              {profil.certifications_obligatoires.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {profil.certifications_obligatoires.map((cert, cIdx) => (
                                    <span key={cIdx} className="text-[10px] bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded border border-purple-100">
                                      {cert}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                          {selectedIndices.length > 1 && (
                            <div className="ml-12 pl-1 border-l-2 border-gray-100">
                              <p className="text-[10px] uppercase font-semibold text-gray-400 mb-1 pl-2">Répartition par lot :</p>
                              <div className="flex flex-wrap gap-2 pl-2">
                                {profil.lotsDistribution.map((dist, dIdx) => (
                                  <span key={dIdx} className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-gray-50 border border-gray-100 text-xs text-gray-600">
                                    <span className="font-medium text-purple-700">Lot {dist.lotNum}</span>
                                    <span className="w-px h-3 bg-gray-300"></span>
                                    <span>{dist.count} pers.</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                       </div>
                     ))}
                     {aggregatedTeam.length === 0 && (
                       <p className="text-sm text-gray-400 italic">Aucune exigence_descriptive spécifique pour la sélection.</p>
                     )}
                   </div>
                 </div>
              </div>
            </div>

            <div className="space-y-6">
               <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                 <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                   <Briefcase className="w-5 h-5 text-indigo-600" />
                   <h3 className="font-bold text-gray-900">Évaluation Technique</h3>
                 </div>
                 <div className="p-4">
                   {selectedLots.map((lot, idx) => (
                     <div key={idx} className={idx > 0 ? "mt-4 pt-4 border-t border-gray-100" : ""}>
                       <h4 className="text-xs font-bold text-indigo-900 uppercase mb-2">
                         {lot.numero_lot === 'Unique' ? 'Lot Unique' : `Lot ${lot.numero_lot}`}
                       </h4>
                       {lot.criteres_jugement?.evaluation_technique?.requise ? (
                          <div className="space-y-2">
                            {(lot.criteres_jugement?.evaluation_technique?.criteres || []).map((crit, cIdx) => (
                              <div key={cIdx} className="flex justify-between items-center text-sm">
                                <span className="text-gray-600">{crit.intitule}</span>
                                <span className="font-medium bg-gray-100 px-2 py-0.5 rounded text-gray-700 text-xs">
                                  {crit.note_max} pts
                                </span>
                              </div>
                            ))}
                          </div>
                       ) : (
                         <p className="text-xs text-gray-400">Pas de notation complexe.</p>
                       )}
                     </div>
                   ))}
                   {selectedLots.length === 0 && <p className="text-sm text-gray-400 italic">Sélectionnez un lot.</p>}
                 </div>
              </div>

               <div className="bg-red-50 rounded-xl border border-red-100 overflow-hidden">
                 <div className="p-4 border-b border-red-100 bg-red-100/50 flex items-center gap-2">
                   <ShieldAlert className="w-5 h-5 text-red-600" />
                   <h3 className="font-bold text-red-900">Points de Vigilance</h3>
                 </div>
                 <ul className="p-4 space-y-2">
                   {(data.risques_eliminatoires_explicites || []).map((risk, idx) => (
                     <li key={idx} className="flex items-start gap-2 text-sm text-red-800">
                       <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"></span>
                       <span>
                         {risk.risque} 
                         {risk.reference_rc && <span className="block text-xs opacity-70 font-mono">({risk.reference_rc})</span>}
                       </span>
                     </li>
                   ))}
                 </ul>
              </div>

              {/* Composant pour afficher les documents originaux uploadés */}
              {data.id && <OriginalDocuments aoId={data.id} />}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
