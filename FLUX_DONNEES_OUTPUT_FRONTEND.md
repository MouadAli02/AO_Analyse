# Flux des Données : De l'Output au Frontend

Ce document explique comment les données sont consommées et utilisées depuis le dossier `data/output/` jusqu'au frontend de l'application AOO-Gouvernance.

## 📋 Table des matières

1. [Vue d'ensemble](#vue-densemble)
2. [Structure des données dans output/](#structure-des-données-dans-output)
3. [Backend : Traitement des données](#backend--traitement-des-données)
4. [API : Exposition des données](#api--exposition-des-données)
5. [Frontend : Consommation des données](#frontend--consommation-des-données)
6. [Flux complet pas à pas](#flux-complet-pas-à-pas)
7. [Schéma de données](#schéma-de-données)

---

## Vue d'ensemble

```
┌─────────────────────┐
│  data/output/       │
│  ├── ao_xxx.json    │  ← Fichiers JSON générés par OCR/LLM
│  ├── ao_yyy.json    │
│  └── ao_zzz.json    │
└─────────────────────┘
          ↓
┌─────────────────────┐
│  WATCHDOG SERVICE   │  ← Surveille les nouveaux fichiers
│  (ParserService)    │
└─────────────────────┘
          ↓
┌─────────────────────┐
│  DATABASE           │
│  ├── appel_offres   │  ← Table principale
│  ├── extractions_ocr│  ← JSON brut validé
│  ├── donnees_metier │  ← Données structurées
│  └── audit_log      │  ← Traçabilité
└─────────────────────┘
          ↓
┌─────────────────────┐
│  API REST           │
│  /api/v1/           │  ← Endpoints FastAPI
│  appels-offres      │
└─────────────────────┘
          ↓
┌─────────────────────┐
│  FRONTEND           │
│  ├── services/api.ts│  ← Client HTTP
│  ├── hooks/useAO.ts │  ← State management
│  └── components/    │  ← UI Components
└─────────────────────┘
```

---

## Structure des données dans output/

### 📁 Emplacement
```
data/output/ao_{uuid}.json
```

### 📄 Structure JSON
Les fichiers dans `output/` contiennent des données structurées extraites des documents d'Appels d'Offres par le système OCR/LLM :

```json
{
  "informations_generales": {
    "client": "Fédération Royale Marocaine de Football",
    "maitre_ouvrage_delegue": "Agence Nationale des Équipements Publics",
    "numero_ao": "29/INF/2025/CMGF",
    "objet": "Acquisition et installation des équipements informatiques...",
    "mode_passation": "Appel d'offres ouvert international sur offres de prix",
    "type_ao": "International",
    "secteur_activite": "Informatique et télécommunications",
    "alloti": true,
    "nbre_lots": 4,
    "dates": {
      "publication": {
        "date": null,
        "heure": null
      },
      "ouverture_plis": {
        "date": "2026-02-06",
        "heure": "10:00:00"
      }
    }
  },
  "modalites_depot": {
    "mode_soumission": "Électronique",
    "plateforme": "www.marchespublics.gov.ma"
  },
  "lots": [
    {
      "numero_lot": 1,
      "intitule_lot": "Acquisition et installation des équipements < Système >",
      "objet_specifique": "...",
      "budget_previsionnel": 13313954.4,
      "delais": {
        "delai_execution": "5 mois",
        "delai_validite_offres": "60 jours"
      },
      "conditions_financieres": {
        "cautionnement_provisoire": {
          "exige": true,
          "montant": 160000,
          "reference": "RC, Article 24"
        },
        "cautionnement_definitif": {
          "exige": true,
          "pourcentage": 3,
          "reference": "CPS, Article 11.2"
        }
      },
      "enveloppe_1": { /* ... */ },
      "enveloppe_2": { /* ... */ }
    }
  ]
}
```

### 🔍 Caractéristiques
- **Format** : JSON structuré
- **Nommage** : `ao_{uuid}.json`
- **Encodage** : UTF-8
- **Taille** : Variable selon la complexité de l'AO (quelques Ko à plusieurs Mo)

---

## Backend : Traitement des données

### 1️⃣ Watchdog - Détection automatique

Le système utilise un **watchdog** qui surveille le dossier `data/output/` pour détecter les nouveaux fichiers JSON.

**Localisation** : `backend/app/services/parser_service.py`

```python
@staticmethod
async def parse_and_validate_json(
    db: AsyncSession,
    json_path: Path
) -> bool:
    """
    Parse et valide un fichier JSON OCR.
    
    Cette fonction est le point d'entrée principal appelé par le Watchdog
    lorsqu'un nouveau fichier JSON est détecté dans output/.
    """
    # 1. Extraire l'ID depuis le nom du fichier
    ao_id = ParserService._extract_ao_id_from_filename(json_path.name)
    
    # 2. Récupérer ou créer l'AO en base
    ao = await AOService.get_ao_by_id(db, ao_id)
    
    # 3. Lire et valider le JSON
    raw_json = await ParserService._read_json_file(json_path)
    validated_data, validation_errors = await ParserService._validate_json(raw_json)
    
    # 4. Sauvegarder dans la base de données
    extraction = await ParserService._save_extraction_ocr(
        db=db,
        ao_id=ao_id,
        raw_json=raw_json,
        validation_errors=validation_errors
    )
    
    # 5. Extraire les données métier
    await ParserService._save_donnees_metier(
        db=db,
        ao_id=ao_id,
        validated_data=validated_data
    )
    
    # 6. Mettre à jour le statut
    await AOService.update_status(
        db=db,
        ao_id=ao_id,
        new_status=AOStatus.COMPLETED
    )
```

### 2️⃣ Validation avec Pydantic

Le JSON brut est validé avec des schémas Pydantic pour garantir l'intégrité des données.

**Localisation** : `backend/app/schemas/extraction.py`

```python
class ExtractionOCRSchema(BaseModel):
    """Schéma de validation pour le JSON OCR."""
    informations_generales: InformationsGeneralesSchema
    modalites_depot: Optional[ModalitesDepotSchema]
    lots: List[LotSchema]
    # ... autres champs
```

### 3️⃣ Sauvegarde en base de données

Les données sont sauvegardées dans **3 tables principales** :

#### Table `appel_offres`
Informations générales et métadonnées de l'AO
```python
class AppelOffre(Base):
    id: str  # UUID
    input_path: str  # Chemin du dossier input
    output_path: str  # Chemin du fichier JSON dans output/
    status: str  # uploaded, processing, completed, failed
    business_status: str  # brouillon, en_cours, depose, etc.
    ao_number: str  # Numéro officiel de l'AO
    created_at: datetime
    updated_at: datetime
```

#### Table `extractions_ocr`
Stockage du JSON brut validé
```python
class ExtractionOCR(Base):
    id: str
    appel_offre_id: str  # FK vers appel_offres
    raw_json: Dict  # JSON COMPLET stocké en JSONB PostgreSQL
    extracted_at: datetime
    confidence_score: float
    validation_errors: Dict
```

#### Table `donnees_metier`
Données métier structurées et indexées
```python
class DonneesMetier(Base):
    id: str
    appel_offre_id: str  # FK vers appel_offres
    client: str
    numero_ao: str
    objet: str
    mode_passation: str
    type_ao: str
    secteur_activite: str
    date_publication: date
    date_ouverture_plis: date
    # ... autres champs extraits et normalisés
```

### 4️⃣ Service AO

**Localisation** : `backend/app/services/ao_service.py`

Le `AOService` gère toutes les opérations CRUD sur les Appels d'Offres :

```python
class AOService:
    @staticmethod
    async def get_ao_by_id(db: AsyncSession, ao_id: str) -> AppelOffre:
        """Récupère un AO avec ses relations."""
        
    @staticmethod
    async def create_ao_from_json_detection(
        db: AsyncSession, 
        ao_id: str, 
        json_path: Path
    ) -> AppelOffre:
        """Crée automatiquement un AO lors de la détection d'un JSON."""
        
    @staticmethod
    async def update_status(
        db: AsyncSession, 
        ao_id: str, 
        new_status: AOStatus
    ):
        """Met à jour le statut et trace dans l'audit_log."""
```

---

## API : Exposition des données

### Endpoints disponibles

**Localisation** : `backend/app/api/v1/appels_offres.py`

#### 1️⃣ Liste de tous les AO
```http
GET /api/v1/appels-offres
```

**Réponse** :
```json
{
  "data": [
    {
      "id": "2a6ae85a-4545-49f5-ba6d-9bfadb238579",
      "informations_generales": { /* ... */ },
      "lots": [ /* ... */ ],
      "suivi_interne": {
        "status_metier": "en_cours",
        "created_at": "2026-01-21T10:30:00",
        "updated_at": "2026-01-21T15:45:00"
      }
    }
  ],
  "error": null
}
```

#### 2️⃣ Récupérer un AO par son ID
```http
GET /api/v1/appels-offres/{ao_id}
```

#### 3️⃣ Récupérer un AO par son numéro
```http
GET /api/v1/appels-offres/numero/{numero_ao}
```

**Exemple** :
```http
GET /api/v1/appels-offres/numero/29/INF/2025/CMGF
```

#### 4️⃣ Mettre à jour un AO
```http
PUT /api/v1/appels-offres/{ao_id}
```

**Body** :
```json
{
  "jsonData": {
    "informations_generales": { /* ... */ },
    "lots": [ /* ... */ ]
  }
}
```

#### 5️⃣ Mettre à jour le statut
```http
PATCH /api/v1/appels-offres/{ao_id}/status
```

**Body** :
```json
{
  "status": "en_cours"
}
```

### Fonction de transformation backend → frontend

**Localisation** : `backend/app/api/v1/appels_offres.py`

```python
def ao_to_frontend(ao: AppelOffre) -> dict:
    """
    Convertit un AppelOffre en format frontend.
    
    Cette fonction fait le pont entre la base de données
    et le format attendu par le frontend React.
    """
    # 1. Récupérer le JSON depuis ExtractionOCR
    json_data = None
    if hasattr(ao, 'extraction') and ao.extraction:
        json_data = ao.extraction.raw_json
    
    # 2. Récupérer les données métier si disponibles
    if hasattr(ao, 'donnees_metier') and ao.donnees_metier:
        dm = ao.donnees_metier
        if hasattr(dm, 'json_data') and dm.json_data:
            json_data = dm.json_data
    
    # 3. Enrichir avec les métadonnées
    if json_data:
        result = dict(json_data)
        result['id'] = ao.id
        
        # Assurer que suivi_interne existe
        if 'suivi_interne' not in result:
            result['suivi_interne'] = {}
        
        # Normaliser le statut métier
        raw_status = getattr(ao, 'business_status', None) or ao.status
        result['suivi_interne']['status_metier'] = normalize_business_status(raw_status)
        result['status'] = ao.status
        
        # Ajouter les horodatages
        result['suivi_interne']['created_at'] = ao.created_at.isoformat()
        result['suivi_interne']['updated_at'] = ao.updated_at.isoformat()
        
        return result
    
    # Fallback si pas de JSON
    return {
        "id": ao.id,
        "informations_generales": { /* données minimales */ },
        "lots": [],
        "suivi_interne": { /* statut et dates */ }
    }
```

### Normalisation des statuts

Le backend normalise les statuts pour assurer la cohérence :

```python
# Statuts métier valides
VALID_BUSINESS_STATUSES = {
    'brouillon',      # En préparation
    'en_cours',       # En cours de traitement
    'depose',         # Soumis
    'attributaire',   # En évaluation/analyse
    'gagne',          # Appouvé
    'perdu'           # Perdu/échoué
}

# Mapping des statuts techniques → métier
STATUS_MAPPING = {
    'uploaded': 'brouillon',
    'processing': 'brouillon',
    'completed': 'en_cours',
    'failed': 'echoué',
    'timeout': 'echoué',
}
```

---

## Frontend : Consommation des données

### 1️⃣ Service API Client

**Localisation** : `aoo-gouvernance (1)/services/api.ts`

Le service API encapsule tous les appels HTTP vers le backend :

```typescript
// Fonction générique pour les appels fetch
async function client<T>(
  endpoint: string, 
  config: ClientConfig = {}
): Promise<T> {
  // 1. Récupérer le token JWT
  const token = localStorage.getItem('auth_token');
  
  // 2. Préparer les headers
  const headers: Record<string, string> = { 
    'Content-Type': 'application/json' 
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  // 3. Effectuer la requête
  const response = await fetch(`${CONFIG.API_BASE_URL}/${endpoint}`, {
    method: config.body ? 'POST' : 'GET',
    headers,
    body: config.body ? JSON.stringify(config.body) : undefined,
    ...config
  });
  
  // 4. Gérer les erreurs (401, 403)
  if (response.status === 401) {
    // Session expirée → redirection login
    localStorage.removeItem('auth_token');
    window.location.href = '/';
  }
  
  // 5. Parser et retourner les données
  return await response.json();
}

// Service AO
export const aoService = {
  // Récupérer tous les AO
  getAll: async (): Promise<AOData[]> => {
    const response = await client<{ data: AOData[] }>('appels-offres');
    return response.data || [];
  },
  
  // Récupérer un AO par son numéro
  getByNumero: async (numero: string): Promise<AOData | undefined> => {
    const response = await client<{ data: any }>(
      `appels-offres/numero/${encodeURIComponent(numero)}`
    );
    return response.data?.jsonData || response.data?.json_data || response.data;
  },
  
  // Récupérer un AO par son ID
  getById: async (id: string): Promise<AOData> => {
    const response = await client<{ data: any }>(`appels-offres/${id}`);
    const ao = response.data;
    return ao.jsonData || ao.json_data || ao;
  },
  
  // Mettre à jour un AO
  update: async (ao: AOData): Promise<AOData> => {
    const response = await client<{ data: any }>(`appels-offres/${ao.id}`, {
      method: 'PUT',
      body: { jsonData: ao }
    });
    return ao;
  },
  
  // Mettre à jour le statut
  updateStatus: async (id: string, status: string): Promise<void> => {
    await client(`appels-offres/${id}/status`, {
      method: 'PATCH',
      body: { status }
    });
  }
};
```

### 2️⃣ Hook React personnalisé

**Localisation** : `aoo-gouvernance (1)/hooks/useAO.ts`

Le hook `useAO` gère l'état et la synchronisation des données :

```typescript
export const useAO = (): UseAOReturn => {
  const [aos, setAos] = useState<AOData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Fonction pour charger les données
  const fetchAOs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await aoService.getAll();
      setAos(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`Erreur API (${err.status}): ${err.message}`);
      } else {
        setError("Erreur lors du chargement des données.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Chargement initial
  useEffect(() => {
    fetchAOs();
  }, [fetchAOs]);

  // Fonction pour mettre à jour un AO (Optimistic UI)
  const updateAO = async (updatedAO: AOData) => {
    try {
      // 1. Mise à jour immédiate dans l'UI
      setAos(prev => prev.map(a => 
        a.id === updatedAO.id ? updatedAO : a
      ));

      // 2. Appel API pour persister
      await aoService.update(updatedAO);
    } catch (err) {
      // 3. Rollback en cas d'erreur
      setError("Impossible de sauvegarder.");
      fetchAOs();  // Recharger les données réelles
    }
  };

  return { aos, loading, error, refreshAOs: fetchAOs, updateAO };
};
```

### 3️⃣ Composants UI

**Localisation** : `aoo-gouvernance (1)/components/AODashboard.tsx`

Le dashboard affiche et filtre les AO :

```tsx
export const AODashboard: React.FC<AODashboardProps> = ({ 
  aos, 
  onSelect 
}) => {
  const [filterStatus, setFilterStatus] = useState<StatutAO | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Calcul des statistiques
  const stats = useMemo(() => {
    const total = aos.length;
    const totalBudget = aos.reduce((acc, ao) => {
      const lots = ao.lots || [];
      return acc + lots.reduce((sum, lot) => 
        sum + (lot.budget_previsionnel || 0), 0
      );
    }, 0);
    
    // AO urgents (< 5 jours avant ouverture)
    const urgent = aos.filter(ao => {
      const dates = ao.informations_generales?.dates?.ouverture_plis;
      if (!dates?.date) return false;
      const days = Math.ceil(
        (new Date(dates.date).getTime() - new Date().getTime()) / 
        (1000 * 60 * 60 * 24)
      );
      return days < 5;
    }).length;
    
    return { total, totalBudget, urgent };
  }, [aos]);

  // Filtrage des AO
  const filteredAOs = useMemo(() => {
    return aos.filter(ao => {
      // 1. Filtre par statut
      const statusMetier = ao.suivi_interne?.status_metier;
      if (filterStatus !== 'all' && statusMetier !== filterStatus) {
        return false;
      }

      // 2. Filtre par recherche textuelle
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const info = ao.informations_generales || {};
        const match = 
          info.client?.toLowerCase().includes(term) ||
          info.objet?.toLowerCase().includes(term) ||
          info.numero_ao?.toLowerCase().includes(term);
        if (!match) return false;
      }

      return true;
    });
  }, [aos, filterStatus, searchTerm]);

  return (
    <div className="dashboard">
      {/* Statistiques */}
      <div className="stats-grid">
        <StatCard 
          title="Total AO" 
          value={stats.total} 
          icon={<LayoutGrid />} 
        />
        <StatCard 
          title="Budget Total" 
          value={`${(stats.totalBudget / 1e6).toFixed(2)} MDH`} 
          icon={<Wallet />} 
        />
        <StatCard 
          title="Urgents" 
          value={stats.urgent} 
          icon={<Clock />} 
        />
      </div>

      {/* Liste des AO */}
      <div className="ao-list">
        {filteredAOs.map(ao => (
          <AOCard key={ao.id} ao={ao} onClick={() => onSelect(ao)} />
        ))}
      </div>
    </div>
  );
};
```

### 4️⃣ Type Definitions

**Localisation** : `aoo-gouvernance (1)/types.ts`

Les types TypeScript définissent la structure des données :

```typescript
export interface AOData {
  id: string;
  informations_generales: {
    client: string;
    numero_ao: string;
    objet: string;
    mode_passation: string;
    type_ao: string;
    secteur_activite: string;
    alloti: boolean;
    nbre_lots: number;
    dates: {
      publication: { date: string | null; heure: string | null };
      ouverture_plis: { date: string; heure: string };
    };
  };
  modalites_depot: {
    mode_soumission: string;
    plateforme: string;
  };
  lots: Lot[];
  suivi_interne?: {
    status_metier: StatutAO;
    created_at: string;
    updated_at: string;
  };
}

export type StatutAO = 
  | 'brouillon'      // En préparation
  | 'en_cours'       // En traitement
  | 'depose'         // Soumis
  | 'attributaire'   // En évaluation
  | 'gagne'          // Appouvé
  | 'perdu';         // Perdu

export interface Lot {
  numero_lot: number;
  intitule_lot: string;
  objet_specifique: string;
  budget_previsionnel: number;
  delais: {
    delai_execution: string;
    delai_validite_offres: string;
  };
  conditions_financieres: {
    cautionnement_provisoire: { /* ... */ };
    cautionnement_definitif: { /* ... */ };
  };
  enveloppe_1: { /* ... */ };
  enveloppe_2: { /* ... */ };
}
```

---

## Flux complet pas à pas

### Scénario : Affichage d'un AO dans le frontend

#### Étape 1 : Génération du fichier JSON
```
1. Le système OCR/LLM traite un document PDF
2. Génère un fichier JSON : data/output/ao_2a6ae85a-4545-49f5-ba6d-9bfadb238579.json
3. Enregistre le fichier sur le disque
```

#### Étape 2 : Détection par le Watchdog
```
1. Le watchdog détecte le nouveau fichier
2. Appelle ParserService.parse_and_validate_json()
3. Extrait l'ID : 2a6ae85a-4545-49f5-ba6d-9bfadb238579
```

#### Étape 3 : Validation et sauvegarde
```
1. Lit le contenu du fichier JSON
2. Valide avec ExtractionOCRSchema (Pydantic)
3. Sauvegarde dans extractions_ocr (JSON brut)
4. Extrait les données métier dans donnees_metier
5. Crée/met à jour l'entrée dans appel_offres
6. Enregistre un audit_log
7. Commit de la transaction
```

#### Étape 4 : Requête frontend
```
1. L'utilisateur ouvre l'application
2. useAO.fetchAOs() est appelé automatiquement
3. aoService.getAll() envoie : GET /api/v1/appels-offres
4. Le backend exécute list_appels_offres()
```

#### Étape 5 : Récupération dans le backend
```
1. Requête SQL : SELECT * FROM appel_offres JOIN extractions_ocr...
2. Pour chaque AO, appelle ao_to_frontend()
3. Récupère le JSON depuis extractions_ocr.raw_json
4. Enrichit avec les métadonnées (id, status, dates)
5. Normalise le statut métier
6. Retourne la liste complète
```

#### Étape 6 : Traitement dans le frontend
```
1. aoService.getAll() reçoit la réponse
2. Parse response.data
3. useAO met à jour l'état : setAos(data)
4. AODashboard re-render avec les nouvelles données
5. Affichage des cartes AO avec toutes les informations
```

#### Étape 7 : Interaction utilisateur
```
1. L'utilisateur clique sur un AO
2. onSelect(ao) est appelé
3. Affichage du détail de l'AO
4. Toutes les informations sont déjà disponibles dans ao.informations_generales, ao.lots, etc.
```

### Diagramme de séquence

```mermaid
sequenceDiagram
    participant OCR as OCR/LLM
    participant FS as data/output/
    participant WD as Watchdog
    participant PS as ParserService
    participant DB as PostgreSQL
    participant API as FastAPI
    participant FE as Frontend

    OCR->>FS: Écrire ao_xxx.json
    WD->>FS: Détecter nouveau fichier
    WD->>PS: parse_and_validate_json(json_path)
    PS->>FS: Lire le contenu JSON
    PS->>PS: Valider avec Pydantic
    PS->>DB: INSERT INTO extractions_ocr (raw_json)
    PS->>DB: INSERT INTO donnees_metier (...)
    PS->>DB: UPDATE appel_offres (status=COMPLETED)
    PS->>DB: INSERT INTO audit_log
    
    Note over DB: Données disponibles
    
    FE->>API: GET /api/v1/appels-offres
    API->>DB: SELECT * FROM appel_offres JOIN extractions_ocr
    DB-->>API: ResultSet
    API->>API: ao_to_frontend(ao)
    API-->>FE: { data: [ao1, ao2, ...] }
    FE->>FE: setAos(data)
    FE->>FE: Render UI
```

---

## Schéma de données

### Base de données PostgreSQL

```sql
-- Table principale
CREATE TABLE appel_offres (
    id UUID PRIMARY KEY,
    input_path VARCHAR(500),
    output_path VARCHAR(500),
    status VARCHAR(50),      -- statut technique
    business_status VARCHAR(50),  -- statut métier
    ao_number VARCHAR(100),
    uploaded_by VARCHAR(255),
    upload_ip VARCHAR(50),
    processing_started_at TIMESTAMP,
    processing_completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Table d'extraction OCR (JSON brut)
CREATE TABLE extractions_ocr (
    id UUID PRIMARY KEY,
    appel_offre_id UUID UNIQUE REFERENCES appel_offres(id) ON DELETE CASCADE,
    raw_json JSONB NOT NULL,  -- JSON COMPLET depuis output/
    extracted_at TIMESTAMP DEFAULT NOW(),
    ocr_version VARCHAR(50),
    llm_model VARCHAR(100),
    confidence_score FLOAT,
    validation_errors JSONB
);

-- Table de données métier (indexées et structurées)
CREATE TABLE donnees_metier (
    id UUID PRIMARY KEY,
    appel_offre_id UUID UNIQUE REFERENCES appel_offres(id) ON DELETE CASCADE,
    client VARCHAR(500),
    numero_ao VARCHAR(100),
    objet TEXT,
    mode_passation VARCHAR(100),
    type_ao VARCHAR(100),
    secteur_activite VARCHAR(200),
    date_publication DATE,
    date_ouverture_plis DATE,
    budget_total DECIMAL(15, 2),
    nombre_lots INTEGER,
    json_data JSONB  -- Données complètes normalisées
);

-- Table d'audit
CREATE TABLE audit_log (
    id UUID PRIMARY KEY,
    appel_offre_id UUID REFERENCES appel_offres(id) ON DELETE CASCADE,
    action VARCHAR(100),
    status_before VARCHAR(50),
    status_after VARCHAR(50),
    details JSONB,
    duration_ms INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Index pour optimiser les requêtes
CREATE INDEX idx_ao_numero ON donnees_metier(numero_ao);
CREATE INDEX idx_ao_client ON donnees_metier(client);
CREATE INDEX idx_ao_date_ouverture ON donnees_metier(date_ouverture_plis);
CREATE INDEX idx_ao_status ON appel_offres(business_status);
```

---

## Résumé des technologies

| Couche | Technologies | Rôle |
|--------|-------------|------|
| **Stockage** | Fichiers JSON | Données brutes générées par OCR/LLM |
| **Surveillance** | Python Watchdog | Détection automatique des nouveaux fichiers |
| **Validation** | Pydantic | Validation et typage des données JSON |
| **Base de données** | PostgreSQL + JSONB | Stockage structuré et indexé |
| **ORM** | SQLAlchemy (async) | Mapping objet-relationnel |
| **API** | FastAPI | Exposition REST des données |
| **HTTP Client** | Fetch API | Communication frontend-backend |
| **State Management** | React Hooks | Gestion de l'état dans le frontend |
| **UI** | React + TypeScript | Interface utilisateur |

---

## Bonnes pratiques observées

### ✅ Backend
- **Validation** : Toutes les données sont validées avec Pydantic avant sauvegarde
- **Normalisation** : Les statuts sont normalisés pour assurer la cohérence
- **Audit** : Toutes les actions sont tracées dans `audit_log`
- **Transactions** : Utilisation de transactions pour garantir l'intégrité
- **Gestion d'erreurs** : Rollback automatique en cas d'échec

### ✅ Frontend
- **Typage fort** : TypeScript pour éviter les erreurs de types
- **Optimistic UI** : Mise à jour immédiate de l'UI, rollback si erreur
- **Error handling** : Gestion centralisée des erreurs API
- **Token management** : Gestion automatique de l'authentification JWT
- **Caching** : État maintenu dans React hooks pour éviter les requêtes inutiles

### ✅ API
- **Format standardisé** : `{ data: ..., error: ... }`
- **Normalisation** : Conversion automatique des formats DB → Frontend
- **Sécurité** : Authentication JWT sur tous les endpoints sensibles
- **Documentation** : OpenAPI/Swagger automatique avec FastAPI

---

## Conclusion

Le flux de données de ce système est conçu pour être **robuste**, **traçable** et **performant** :

1. ✅ **Détection automatique** des nouveaux fichiers
2. ✅ **Validation stricte** avec Pydantic
3. ✅ **Stockage structuré** en PostgreSQL avec JSONB
4. ✅ **API REST** bien documentée
5. ✅ **Frontend réactif** avec state management optimisé
6. ✅ **Traçabilité complète** via audit logs
7. ✅ **Gestion d'erreurs** à chaque niveau

Cette architecture garantit que les données extraites par l'OCR/LLM sont fiables, facilement accessibles et présentées de manière cohérente dans l'interface utilisateur.
