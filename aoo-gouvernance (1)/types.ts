

export interface DocumentRequis {
  id?: string; // Identifiant unique
  scope?: 'GLOBAL' | 'LOT'; // Portée du document
  document: string | null;
  exigence_descriptive: string | null;
  applicabilite: string | null;
  eliminatoire: boolean | null;
  reference: string | null;
  lotNumber?: string | number | null; // Numéro de lot pour affichage TYPE
  originalIndex?: number; // Index original dans le lot (pour suppression)
  lotIndex?: number; // Index du lot dans effectiveLots (pour suppression)
  // UI helpers
  status?: 'pending' | 'uploaded' | 'validated';
  fileId?: string;
  fileName?: string;
}

export interface ProfilExige {
  profil: string | null;
  nombre: number | null;
  formation: string | null;
  experience: string | null;
  certifications_obligatoires: string[];
}

export interface Lot {
  id?: string;
  numero_lot: string | number | null;
  intitule_lot: string | null;
  objet_specifique: string | null;
  budget_previsionnel: number | null;
  delais: {
    delai_execution: string | null;
    delai_validite_offres: string | null;
  };
  conditions_financieres: {
    cautionnement_provisoire: {
      exige: boolean | null;
      montant: number | null;
    };
    cautionnement_definitif: {
      exige: boolean | null;
      pourcentage: number | null;
    };
  };
  enveloppe_1: {
    dossier_administratif: {
      documents_requis: DocumentRequis[];
    };
    dossier_technique_qualification_env1: {
      documents_requis: DocumentRequis[];
    };
  };
  enveloppe_2: {
    offre_financiere: {
      documents_requis: DocumentRequis[];
    };
  };
  enveloppe_3: {
    offre_technique: {
      documents_requis: DocumentRequis[];
    };
    equipe_projet: {
      profils_exiges: ProfilExige[];
    };
  };
  documentation_technique_depot_physique: {
    requis: boolean | null;
    documents_concernes: any[];
    lieu_depot: string | null;
    date_limite_depot: string | null;
  };
  visite_lieux: {
    obligatoire: boolean | null;
    date: string | null;
    lieu_rdv: string | null;
    sanction_non_participation: string | null;
    documents_requis: any[];
  };
  criteres_jugement: {
    evaluation_technique: {
      requise: boolean | null;
      note_max: number | null;
      criteres: { intitule: string; note_max: number }[];
    };
  };
}

export type StatutAO = 'Nouveau' | 'en_cours' | 'depose' | 'Attribué' | 'gagne' | 'Non Attribué';

export interface SuiviInterne {
  status_metier: StatutAO;
  progression: number; // 0 à 100
  responsable: string;
  priorite: 'haute' | 'moyenne' | 'basse';
}

export interface DocumentSource {
  nom: string;
  type: 'PDF' | 'ZIP' | 'DOCX' | 'XLSX';
  date_upload: string;
  taille?: string;
  url?: string;
}

// Structure pour les fichiers uploadés stockés par le backend
export interface UploadedFileInfo {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  uploadedAt: string;
  enveloppe: string;
  sectionId: string;
  documentIndex: number;
  storagePath?: string;
}

export interface AOData {
  id?: string;
  status?: 'uploaded' | 'processing' | 'completed' | 'failed' | 'timeout';
  // Fichiers uploadés par section et index (clé: "sectionId_documentIndex")
  _uploaded_files?: Record<string, UploadedFileInfo[]>;
  ui_state?: {
    selectedLots?: number[];
    docStatus?: Record<string, 'pending' | 'uploaded' | 'validated'>;
    docOverrides?: Record<string, Partial<DocumentRequis>>;
    addedDocs?: Record<string, DocumentRequis[]>;
  };
  informations_generales: {
    client: string | null;
    maitre_ouvrage_delegue?: string | null;
    numero_ao: string | null;
    objet: string | null;
    mode_passation: string | null;
    type_ao: string | null;
    secteur_activite: string | null;
    alloti: boolean | null;
    nbre_lots: number | null;
    dates: {
      publication: { date: string | null; heure: string | null };
      ouverture_plis: { date: string | null; heure: string | null };
    };
  };
  modalites_depot: {
    mode_soumission: string | null;
    plateforme: string | null;
  };
  documents_source: DocumentSource[];
  lots: Lot[];
  risques_eliminatoires_explicites: { risque: string | null; reference_rc: string | null }[];
  suivi_interne: SuiviInterne;
}
