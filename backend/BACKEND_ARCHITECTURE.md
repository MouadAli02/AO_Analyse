# 🏗️ Architecture Backend - Système OCR-AI pour Appels d'Offres

## 📋 Table des matières
- [Vue d'ensemble](#vue-densemble)
- [Architecture globale](#architecture-globale)
- [Flux de données](#flux-de-données)
- [Composants détaillés](#composants-détaillés)
- [Base de données](#base-de-données)
- [Services métier](#services-métier)
- [API Endpoints](#api-endpoints)
- [Configuration](#configuration)

---

## 🎯 Vue d'ensemble

Le backend est un système FastAPI asynchrone qui :
1. **Reçoit** des PDFs depuis le frontend
2. **Sauvegarde** les PDFs dans un dossier `input/`
3. **Attend** qu'un système OCR externe (watcher) traite les PDFs
4. **Détecte** automatiquement les JSONs générés dans `output/`
5. **Parse et valide** les données extraites
6. **Stocke** tout dans PostgreSQL
7. **Expose** des APIs REST pour le frontend

### Caractéristiques techniques
- **Framework** : FastAPI (Python 3.13)
- **Base de données** : PostgreSQL avec SQLAlchemy 2.0 (async)
- **ORM** : SQLAlchemy avec relations déclaratives
- **Validation** : Pydantic v2
- **Détection fichiers** : Watchdog (inotify)
- **Migrations** : Alembic
- **Rate limiting** : SlowAPI
- **CORS** : Configuré pour le frontend

---

## 🏛️ Architecture globale

```mermaid
graph TB
    subgraph Frontend["🖥️ Frontend (React + TypeScript)"]
        UI[Interface utilisateur]
    end

    subgraph Backend["⚙️ Backend (FastAPI)"]
        API[API REST FastAPI]
        Services[Services métier]
        DB[Base PostgreSQL]
        
        subgraph Services métier
            Upload[UploadService]
            AO[AOService]
            Parser[ParserService]
            Watchdog[WatchdogService]
        end
    end

    subgraph Filesystem["📁 Système de fichiers"]
        Input[input/ - PDFs]
        Output[output/ - JSONs]
    end

    subgraph ExternalOCR["🤖 Système OCR externe (CLI Python)"]
        Watcher[Watcher OCR-IA]
    end

    UI -->|1. Upload PDFs| API
    API -->|2. Sauvegarde| Input
    API -->|3. Crée entrée DB| DB
    
    Watcher -.->|4. Surveille| Input
    Watcher -.->|5. Traite PDFs| ExternalOCR
    Watcher -.->|6. Génère JSON| Output
    
    Watchdog -.->|7. Détecte nouveau fichier| Output
    Watchdog -->|8. Appelle| Parser
    Parser -->|9. Parse & valide| DB
    Parser -->|10. Met à jour statut| DB
    
    API -->|11. Récupère données| DB
    API -->|12. Renvoie JSON| UI

    style Frontend fill:#e1f5ff
    style Backend fill:#fff4e1
    style Filesystem fill:#e8f5e9
    style ExternalOCR fill:#f3e5f5
```

---

## 🔄 Flux de données détaillé

```mermaid
sequenceDiagram
    participant U as 👤 Utilisateur
    participant F as 🖥️ Frontend
    participant A as ⚙️ API Backend
    participant US as 📤 UploadService
    participant AOS as 🗂️ AOService
    participant FS as 📁 Filesystem
    participant W as 👁️ WatchdogService
    participant OCR as 🤖 Watcher OCR
    participant PS as 📖 ParserService
    participant DB as 🗄️ PostgreSQL

    %% Phase 1: Upload
    U->>F: Upload PDFs
    F->>A: POST /api/appels-offres/upload
    A->>US: validate_files(files)
    US->>US: Vérif taille, type, checksum
    US->>FS: Sauver dans input/ao_UUID/
    US-->>A: Liste fichiers sauvés
    
    A->>AOS: create_ao(files_info)
    AOS->>DB: INSERT appel_offres
    AOS->>DB: INSERT documents
    DB-->>AOS: AO créé (status='uploaded')
    AOS-->>A: AO avec ID
    A-->>F: {data: {id, status: 'uploaded'}}
    F->>F: Démarre polling sur ID
    
    %% Phase 2: Traitement OCR (externe)
    Note over FS,OCR: Le watcher OCR externe surveille input/
    OCR->>FS: Détecte nouveaux PDFs
    OCR->>OCR: Extraction OCR + LLM
    OCR->>FS: Écrit JSON dans output/ao_UUID.json
    
    %% Phase 3: Détection et parsing
    W->>FS: Détecte ao_UUID.json (inotify)
    W->>PS: on_file_detected(json_path)
    
    PS->>FS: Lit JSON
    PS->>PS: Valide avec Pydantic
    PS->>DB: INSERT extraction_ocr
    PS->>DB: INSERT donnees_metier
    PS->>AOS: update_status('completed')
    AOS->>DB: UPDATE appel_offres SET status='completed'
    
    %% Phase 4: Frontend récupère résultat
    F->>A: GET /api/appels-offres/{id} (polling)
    A->>DB: SELECT * FROM appel_offres WHERE id=...
    DB-->>A: AO avec status='completed'
    A-->>F: {data: {status: 'completed', ...}}
    F->>F: Affiche "Parsing terminé!"
    F->>F: Recharge la page
```

---

## 🧩 Composants détaillés

### 1. 📡 API Layer (`app/api/v1/`)

```mermaid
graph LR
    subgraph API Endpoints
        A1["/api/v1/ao/*<br/>API backend"]
        A2["/api/appels-offres/*<br/>API frontend"]
        A3["/health<br/>Health check"]
    end
    
    A1 --> S1[AOService]
    A2 --> S1
    A2 --> S2[UploadService]
    
    style A1 fill:#ffecb3
    style A2 fill:#c8e6c9
    style A3 fill:#b3e5fc
```

#### Endpoints principaux

**`/api/appels-offres/*` (Frontend)**
- `POST /upload` - Upload de PDFs
- `GET /` - Liste tous les AOs
- `GET /{id}` - Détails d'un AO
- `PUT /{id}` - Mise à jour
- `DELETE /{id}` - Suppression

**`/api/v1/ao/*` (Backend interne)**
- Plus d'endpoints techniques pour le monitoring

### 2. 🔧 Services Layer (`app/services/`)

```mermaid
graph TD
    subgraph Services métier
        US[UploadService]
        AOS[AOService]
        PS[ParserService]
        WS[WatchdogService]
    end
    
    subgraph Responsabilités
        US --> US1[Validation fichiers]
        US --> US2[Calcul checksum]
        US --> US3[Sauvegarde filesystem]
        
        AOS --> AOS1[CRUD Appels d'Offres]
        AOS --> AOS2[Gestion statuts]
        AOS --> AOS3[Audit logging]
        
        PS --> PS1[Lecture JSON]
        PS --> PS2[Validation Pydantic]
        PS --> PS3[Extraction données]
        PS --> PS4[Transaction DB]
        
        WS --> WS1[Détection fichiers]
        WS --> WS2[Polling fallback]
        WS --> WS3[Callback async]
    end
    
    style US fill:#fff9c4
    style AOS fill:#f0f4c3
    style PS fill:#dcedc8
    style WS fill:#c5e1a5
```

#### UploadService
**Fichier** : `app/services/upload_service.py`

```python
class UploadService:
    # Validation stricte
    - validate_file_size()
    - validate_file_type()
    - calculate_checksum()  # SHA256
    
    # Sauvegarde organisée
    - save_files()  # input/ao_UUID/*.pdf
    - detect_document_type()  # RC, CPS, Avis...
```

**Règles de validation** :
- Taille max : 50 MB par fichier
- Types acceptés : `application/pdf`
- Extensions : `.pdf` uniquement
- Checksum SHA256 pour détection doublons

#### AOService
**Fichier** : `app/services/ao_service.py`

```python
class AOService:
    # CRUD
    - create_ao()
    - get_ao_by_id()
    - list_aos()
    - update_ao()
    - delete_ao()
    
    # Statuts
    - update_status()  # Transitions validées
    - get_status_statistics()
    
    # Audit
    - log_audit_event()  # Traçabilité
```

**États possibles** :
```
uploaded → processing → completed
                     ↓
                   failed
```

#### ParserService
**Fichier** : `app/services/parser_service.py`

```python
class ParserService:
    # Parsing
    - parse_and_validate_json()  # Point d'entrée
    - _read_json_file()  # Retry avec backoff
    - _validate_json()  # Pydantic validation
    
    # Extraction
    - _extract_metier_data()  # Données structurées
    - _safe_convert_date()
    - _safe_convert_decimal()
```

**Processus** :
1. Lit le JSON depuis `output/`
2. Valide la structure avec Pydantic
3. Extrait les données métier
4. Crée `ExtractionOCR` et `DonneesMetier`
5. Met à jour le statut de l'AO

#### WatchdogService
**Fichier** : `app/services/watchdog_service.py`

```python
class WatchdogService:
    # Détection temps réel
    - start()  # Lance Observer
    - stop()   # Arrête proprement
    
    # Handler
    - on_created()  # Déclenché par inotify
    - _wait_for_file_stable()  # Anti race-condition
```

**Fonctionnement** :
- Utilise `watchdog` (inotify sur Linux)
- Surveille `output/`
- Détecte les `.json` créés
- Appelle `ParserService.parse_and_validate_json()`

---

## 🗄️ Base de données

### Schéma relationnel

```mermaid
erDiagram
    APPEL_OFFRES ||--o{ DOCUMENTS : "contient"
    APPEL_OFFRES ||--o| EXTRACTIONS_OCR : "a"
    APPEL_OFFRES ||--o| DONNEES_METIER : "a"
    APPEL_OFFRES ||--o{ AUDIT_LOGS : "génère"

    APPEL_OFFRES {
        uuid id PK
        string ao_number
        enum status
        timestamp created_at
        timestamp updated_at
        string uploaded_by
        string upload_ip
        string input_path
        string output_path
        int total_documents
        bigint total_size_bytes
        int processing_duration_ms
        string error_message
        int retry_count
    }

    DOCUMENTS {
        uuid id PK
        uuid appel_offre_id FK
        string filename
        string original_filename
        string file_path
        int file_size
        string mime_type
        string checksum
        int upload_order
        timestamp created_at
    }

    EXTRACTIONS_OCR {
        uuid id PK
        uuid appel_offre_id FK
        jsonb raw_json
        timestamp extracted_at
        string ocr_version
        string llm_model
        float confidence_score
        jsonb validation_errors
    }

    DONNEES_METIER {
        uuid id PK
        uuid appel_offre_id FK
        string client
        string numero_ao
        text objet
        string mode_passation
        date date_publication
        date date_remise_plis
        boolean cautionnement_provisoire_exige
        decimal cautionnement_provisoire_montant
        jsonb documents_requis
        jsonb enveloppes
        jsonb profils_exiges
        jsonb criteres_jugement
        timestamp created_at
        timestamp updated_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid appel_offre_id FK
        string action
        string performed_by
        string ip_address
        jsonb changes
        timestamp created_at
    }
```

### Tables principales

#### 1. `appel_offres`
**Rôle** : Table centrale, un enregistrement = un dossier d'appel d'offre

**Champs clés** :
- `id` : UUID unique
- `status` : État du traitement (`uploaded`, `processing`, `completed`, `failed`)
- `input_path` : Chemin vers les PDFs (`input/ao_UUID/`)
- `output_path` : Chemin vers le JSON (`output/ao_UUID.json`)
- `total_documents` : Nombre de PDFs uploadés
- `processing_duration_ms` : Temps de traitement OCR

#### 2. `documents`
**Rôle** : Liste des PDFs uploadés pour chaque AO

**Champs clés** :
- `appel_offre_id` : FK vers `appel_offres`
- `checksum` : SHA256 (détection doublons)
- `upload_order` : Ordre d'upload
- `file_path` : Chemin physique

#### 3. `extractions_ocr`
**Rôle** : Stocke le JSON brut généré par le watcher OCR

**Champs clés** :
- `raw_json` : JSONB (PostgreSQL) contenant tout le JSON
- `ocr_version` : Version du système OCR
- `llm_model` : Modèle LLM utilisé
- `confidence_score` : Score de confiance

#### 4. `donnees_metier`
**Rôle** : Données structurées extraites du JSON

**Champs clés** :
- 50+ colonnes typées (dates, montants, textes)
- Champs JSONB pour données complexes :
  - `documents_requis`
  - `enveloppes`
  - `profils_exiges`
  - `criteres_jugement`

#### 5. `audit_logs`
**Rôle** : Traçabilité de toutes les actions

**Champs clés** :
- `action` : Type d'action (CREATE, UPDATE, DELETE, etc.)
- `performed_by` : Qui a fait l'action
- `changes` : JSONB avec détails des modifications

---

## 🔧 Services métier (détail)

### Architecture des services

```mermaid
graph TB
    subgraph "🎯 Point d'entrée"
        API[API Router]
    end
    
    subgraph "🔧 Services métier"
        direction TB
        US[UploadService]
        AOS[AOService]
        PS[ParserService]
        WS[WatchdogService]
    end
    
    subgraph "🗄️ Persistance"
        Models[SQLAlchemy Models]
        DB[(PostgreSQL)]
    end
    
    subgraph "📁 Filesystem"
        Input[input/]
        Output[output/]
    end
    
    API -->|1. Upload| US
    US -->|Sauvegarde| Input
    US -->|Crée AO| AOS
    
    AOS -->|CRUD| Models
    Models -->|ORM| DB
    
    WS -.->|Surveille| Output
    WS -->|Détecte JSON| PS
    PS -->|Parse| Models
    
    style API fill:#4fc3f7
    style US fill:#fff176
    style AOS fill:#aed581
    style PS fill:#81c784
    style WS fill:#64b5f6
    style DB fill:#ef5350
```

### Flux d'upload complet

```mermaid
stateDiagram-v2
    [*] --> Validation: Upload PDFs
    
    Validation --> Rejected: Erreur validation
    Validation --> Sauvegarde: ✓ Fichiers valides
    
    Sauvegarde --> CreateAO: Fichiers sauvés
    CreateAO --> Uploaded: AO créé en DB
    
    Uploaded --> Processing: Watcher détecte
    Processing --> Parsing: JSON généré
    
    Parsing --> Completed: ✓ Parsing OK
    Parsing --> Failed: ✗ Erreur parsing
    
    Completed --> [*]
    Failed --> [*]
    Rejected --> [*]
    
    note right of Validation
        UploadService
        - Taille < 50MB
        - Type = PDF
        - Checksum unique
    end note
    
    note right of CreateAO
        AOService
        - INSERT appel_offres
        - INSERT documents
        - status='uploaded'
    end note
    
    note right of Parsing
        ParserService
        - Valide JSON Pydantic
        - Extrait données métier
        - UPDATE status='completed'
    end note
```

---

## 🌐 API Endpoints

### Mapping Frontend ↔ Backend

```mermaid
graph LR
    subgraph Frontend Calls
        F1["POST /api/appels-offres/upload"]
        F2["GET /api/appels-offres"]
        F3["GET /api/appels-offres/:id"]
        F4["PUT /api/appels-offres/:id"]
        F5["DELETE /api/appels-offres/:id"]
    end
    
    subgraph Backend Router
        R[appels_offres.py]
    end
    
    subgraph Services
        S1[UploadService]
        S2[AOService]
    end
    
    F1 --> R --> S1
    F2 --> R --> S2
    F3 --> R --> S2
    F4 --> R --> S2
    F5 --> R --> S2
    
    style F1 fill:#c8e6c9
    style R fill:#fff9c4
    style S1 fill:#ffccbc
    style S2 fill:#ffccbc
```

### Détail des endpoints

#### `POST /api/appels-offres/upload`
**Rôle** : Upload de PDFs et création d'un AO

**Request** :
```http
POST /api/appels-offres/upload
Content-Type: multipart/form-data

files: [fichier1.pdf, fichier2.pdf, ...]
uploaded_by: "user@example.com" (optionnel)
```

**Response 201** :
```json
{
  "data": {
    "id": "e1d98069-ceb4-496f-a89e-e28ba5d0dffe",
    "ao_number": "AO-20260105-1234",
    "status": "uploaded",
    "created_at": "2026-01-05T10:30:00Z",
    "total_documents": 3,
    "documents": [
      {
        "id": "...",
        "filename": "document1.pdf",
        "file_size": 1048576
      }
    ]
  },
  "error": null
}
```

#### `GET /api/appels-offres/{id}`
**Rôle** : Récupère les détails d'un AO (utilisé pour le polling)

**Response 200** :
```json
{
  "data": {
    "id": "e1d98069-...",
    "status": "completed",  // ou "processing", "uploaded"
    "donnees_metier": {
      "client": "Ministère XYZ",
      "numero_ao": "123/2026",
      "date_remise_plis": "2026-02-15"
    }
  }
}
```

#### `GET /api/appels-offres`
**Rôle** : Liste tous les AOs avec pagination

**Query params** :
- `page` : Numéro de page (default: 1)
- `page_size` : Taille page (default: 20)
- `status` : Filtre par statut

**Response 200** :
```json
{
  "data": {
    "items": [...],
    "total": 42,
    "page": 1,
    "page_size": 20,
    "pages": 3
  }
}
```

---

## ⚙️ Configuration

### Variables d'environnement

**Fichier** : `backend/.env`

```env
# Application
APP_NAME="AO Backend API"
APP_VERSION="1.0.0"
ENVIRONMENT=development

# Database
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/ao_db
DATABASE_POOL_SIZE=10
DATABASE_MAX_OVERFLOW=20

# Paths
INPUT_DIR=./input
OUTPUT_DIR=./output

# Watchdog
WATCHDOG_ENABLED=true
WATCHDOG_POLLING_INTERVAL=10

# API
CORS_ORIGINS=["http://localhost:3000"]
API_V1_PREFIX=/api/v1

# Upload
MAX_FILE_SIZE_MB=50
ALLOWED_MIME_TYPES=["application/pdf"]
```

### Configuration dynamique

**Fichier** : `app/config.py`

```python
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    app_name: str
    app_version: str
    environment: str
    
    database_url: str
    database_pool_size: int = 10
    
    watchdog_enabled: bool = True
    input_dir: Path = Path("./input")
    output_dir: Path = Path("./output")
    
    max_file_size_mb: int = 50
    
    @property
    def is_development(self) -> bool:
        return self.environment == "development"
```

---

## 🚀 Cycle de vie de l'application

### Startup sequence

```mermaid
sequenceDiagram
    participant Main as main.py
    participant DB as Database
    participant WS as WatchdogService
    participant API as FastAPI
    
    Main->>Main: setup_logging()
    Main->>DB: init_db()
    DB->>DB: CREATE tables if not exists
    DB-->>Main: ✓
    
    Main->>WS: start()
    WS->>WS: Observer.start()
    WS-->>Main: ✓ Watching output/
    
    Main->>API: app.run()
    API-->>Main: 🎉 Ready on :8000
```

**Code** (`app/main.py`) :

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    # 🚀 Startup
    setup_logging()
    await init_db()
    
    watchdog_service = WatchdogService(callback=on_file_detected)
    watchdog_service.start()
    
    yield  # Application running
    
    # 🛑 Shutdown
    watchdog_service.stop()
    await close_db()
```

---

## 🔍 Points d'attention

### 1. Communication Backend ↔ OCR Watcher
**Méthode** : Filesystem comme bus de communication
- Backend écrit dans `input/`
- Watcher lit `input/` et écrit dans `output/`
- Backend surveille `output/` avec Watchdog

**Avantages** :
- ✅ Découplage total (pas de réseau)
- ✅ Aucune modification du watcher nécessaire
- ✅ Simplicité

**Inconvénients** :
- ⚠️ Pas de feedback en temps réel du watcher
- ⚠️ Dépend de la vitesse du filesystem

### 2. Gestion des états

```mermaid
stateDiagram-v2
    [*] --> uploaded: Upload PDFs
    uploaded --> processing: Watcher détecte
    processing --> completed: Parsing OK
    processing --> failed: Erreur OCR/Parsing
    
    failed --> uploaded: Retry
    
    completed --> [*]
    
    note right of uploaded
        Documents sauvés
        AO créé en DB
    end note
    
    note right of processing
        Watcher en cours
        Pas de données extraites
    end note
    
    note right of completed
        JSON parsé
        Données en DB
    end note
```

### 3. Robustesse

**Retry mechanisms** :
- Lecture JSON : 3 tentatives avec backoff exponentiel
- Détection fichier : Attente stabilisation (évite race conditions)

**Transactions DB** :
- Tout parsing est dans une transaction
- Rollback automatique en cas d'erreur

**Logging** :
- Tous les événements tracés
- Niveaux : DEBUG, INFO, WARNING, ERROR

---

## 📊 Monitoring et observabilité

### Endpoints de santé

```http
GET /health
GET /api/health
```

**Response** :
```json
{
  "status": "healthy",
  "timestamp": "2026-01-05T10:30:00Z",
  "version": "1.0.0",
  "database": "connected",
  "watchdog": "running"
}
```

### Métriques disponibles

- Nombre d'AOs par statut
- Temps moyen de traitement
- Taux d'erreur parsing
- Taille moyenne des uploads

---

## 🛠️ Développement

### Structure projet

```
backend/
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── ao.py              # Endpoints /api/v1/ao
│   │       ├── appels_offres.py   # Endpoints /api/appels-offres
│   │       └── health.py          # Health checks
│   ├── core/
│   │   ├── exceptions.py          # Exceptions custom
│   │   └── logging.py             # Config logging
│   ├── models/
│   │   ├── ao.py                  # Modèle AppelOffre
│   │   ├── extraction.py          # Modèles OCR & Métier
│   │   └── audit.py               # Modèle AuditLog
│   ├── schemas/
│   │   ├── ao.py                  # Schémas Pydantic AO
│   │   └── extraction.py          # Schémas OCR
│   ├── services/
│   │   ├── ao_service.py          # Logique métier AO
│   │   ├── upload_service.py      # Gestion uploads
│   │   ├── parser_service.py      # Parsing JSON
│   │   └── watchdog_service.py    # Surveillance filesystem
│   ├── config.py                  # Configuration globale
│   ├── database.py                # Setup SQLAlchemy
│   └── main.py                    # Point d'entrée FastAPI
├── alembic/                       # Migrations DB
├── tests/                         # Tests unitaires
└── requirements.txt
```

### Commandes utiles

```bash
# Lancer le serveur
cd backend
uvicorn app.main:app --reload --port 8000

# Migrations
alembic upgrade head
alembic revision --autogenerate -m "Description"

# Tests
pytest tests/
```

---

## 📝 Résumé

Le backend est un système **event-driven** qui :

1. ✅ **Reçoit** les PDFs via API REST
2. ✅ **Sauvegarde** dans un dossier surveillé
3. ✅ **Détecte** automatiquement les JSONs générés
4. ✅ **Parse et valide** avec Pydantic
5. ✅ **Stocke** dans PostgreSQL avec relations
6. ✅ **Expose** les données au frontend

**Points forts** :
- 🚀 Asynchrone (FastAPI + asyncio)
- 🔒 Robuste (transactions, retry, validation)
- 📊 Observable (logging, health checks)
- 🔧 Découplé (filesystem comme bus)

**Limitations** :
- ⚠️ Dépend du watcher externe
- ⚠️ Pas de feedback temps réel du watcher
- ⚠️ Polling nécessaire côté frontend
