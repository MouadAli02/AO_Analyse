# Backend FastAPI - Index Documentation

## 📚 Documentation Complète

### 🎯 Démarrage Rapide
- **[README.md](README.md)** - Vue d'ensemble et installation
- **[QUICKSTART.md](QUICKSTART.md)** - Guide de démarrage étape par étape

### 🏗️ Architecture
- **[ARCHITECTURE.md](ARCHITECTURE.md)** - Architecture technique détaillée

### 🚀 Déploiement
- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Guide de déploiement production
- **[docker-compose.yml](docker-compose.yml)** - Configuration Docker
- **[Dockerfile](Dockerfile)** - Image Docker

### 💻 Code
- **[example_client.py](example_client.py)** - Client Python exemple
- **[requirements.txt](requirements.txt)** - Dépendances Python

### 🧪 Tests
- **[tests/](tests/)** - Suite de tests complète

---

## 📁 Structure Projet

```
backend/
│
├── 📄 Documentation
│   ├── README.md                 # Vue d'ensemble
│   ├── QUICKSTART.md            # Démarrage rapide
│   ├── ARCHITECTURE.md          # Architecture technique
│   ├── DEPLOYMENT.md            # Guide déploiement
│   └── INDEX.md                 # Ce fichier
│
├── ⚙️ Configuration
│   ├── .env.example             # Template variables environnement
│   ├── requirements.txt         # Dépendances Python
│   ├── alembic.ini             # Configuration migrations
│   ├── docker-compose.yml      # Docker orchestration
│   ├── Dockerfile              # Image Docker
│   └── .gitignore              # Git ignore rules
│
├── 🐍 Application (app/)
│   ├── main.py                 # Point d'entrée FastAPI
│   ├── config.py               # Configuration centralisée
│   ├── database.py             # Connexion PostgreSQL async
│   │
│   ├── 🌐 api/
│   │   └── v1/
│   │       ├── ao.py           # Endpoints AO
│   │       └── health.py       # Health checks
│   │
│   ├── 📦 models/              # SQLAlchemy ORM
│   │   ├── ao.py              # AppelOffre
│   │   ├── document.py        # Document
│   │   ├── extraction.py      # ExtractionOCR, DonneesMetier
│   │   └── audit.py           # AuditLog
│   │
│   ├── 📋 schemas/             # Pydantic validation
│   │   ├── ao.py              # Schémas AO
│   │   ├── document.py        # Schémas Document
│   │   ├── extraction.py      # Schéma JSON OCR (181 lignes)
│   │   └── metier.py          # Schémas données métier
│   │
│   ├── 🔧 services/            # Business logic
│   │   ├── ao_service.py           # Gestion AO (CRUD, statuts)
│   │   ├── upload_service.py       # Upload & validation fichiers
│   │   ├── watchdog_service.py     # 🔔 Détection temps réel
│   │   └── parser_service.py       # 📖 Parsing & validation JSON
│   │
│   ├── 🛠️ core/               # Utilitaires
│   │   ├── logging.py         # Logging structuré
│   │   └── exceptions.py      # Exceptions personnalisées
│   │
│   └── utils/                 # Helpers (placeholder)
│
├── 🗄️ alembic/               # Migrations DB
│   ├── env.py                # Configuration async
│   └── script.py.mako        # Template migration
│
├── 🧪 tests/                  # Tests
│   ├── conftest.py           # Fixtures pytest
│   ├── test_api/             # Tests endpoints
│   ├── test_services/        # Tests services
│   └── test_integration/     # Tests intégration
│
├──  logs/                  # Logs applicatifs
│   └── app.log
│
└── 💾 Données (hors repo)
    ├── data/input/           # Documents à traiter (watcher read)
    ├── data/output/          # JSON générés (watcher write)
    └── data/archive/         # Archives
```

---

## 🔑 Composants Clés

### 1. **WatchdogService** 🔔
**Fichier:** [app/services/watchdog_service.py](app/services/watchdog_service.py)

**Responsabilité:** Détection temps réel des fichiers JSON générés par le watcher OCR-IA

**Fonctionnalités:**
- Observer filesystem (inotify/Windows)
- Détection `output/ao_*.json`
- Stabilisation fichier (évite race conditions)
- Callback asynchrone vers ParserService
- Fallback polling pour systèmes sans inotify

**Workflow:**
```
Watchdog observe output/
  ↓
Fichier créé: ao_<ID>.json
  ↓
Attente stabilisation (2s)
  ↓
Trigger parsing automatique
```

### 2. **ParserService** 📖
**Fichier:** [app/services/parser_service.py](app/services/parser_service.py)

**Responsabilité:** Parse et valide le JSON OCR, extrait données métier

**Fonctionnalités:**
- Lecture JSON avec retry
- Validation stricte Pydantic (181 lignes de schéma)
- Extraction données structurées
- Mode dégradé (sauvegarde avec erreurs)
- Transaction atomique

**Workflow:**
```
Lire JSON → Valider Pydantic → Extraire données métier → Save DB
                ↓ (erreurs)
          Mode dégradé (warnings)
```

### 3. **UploadService**
**Fichier:** [app/services/upload_service.py](app/services/upload_service.py)

**Responsabilité:** Gestion upload fichiers avec validation stricte

**Validations:**
- Extension (.pdf)
- Taille (< 50MB)
- MIME type (magic)
- Checksum SHA256
- Nombre max fichiers (10)

### 4. **AOService**
**Fichier:** [app/services/ao_service.py](app/services/ao_service.py)

**Responsabilité:** Orchestration AO et audit

**Fonctionnalités:**
- CRUD complet
- Gestion statuts (`uploaded` → `processing` → `completed`)
- Calcul métriques
- Audit automatique

---

## 🔄 Flux Complet

### Phase 1: Upload
```
Client → POST /api/v1/ao + PDFs
  ↓
UploadService.validate_file()
  ↓
AOService.create_ao() (status: uploaded)
  ↓
Créer input/ao_<ID>/
  ↓
Copier fichiers + checksum
  ↓
Response 201 + ao_id
```

### Phase 2: Traitement (Watcher autonome)
```
Watcher détecte input/ao_<ID>/
  ↓
OCR + IA (30s - 5min)
  ↓
Génère output/ao_<ID>.json
```

### Phase 3: Détection
```
WatchdogService détecte output/ao_<ID>.json
  ↓
Stabilisation fichier
  ↓
Trigger ParserService.parse_and_validate_json()
```

### Phase 4: Parsing
```
Lire JSON
  ↓
Validation Pydantic (ExtractionOCRSchema)
  ↓
Save ExtractionOCR (raw JSON)
  ↓
Extraire DonneesMetier (champs structurés)
  ↓
Status: completed
  ↓
Commit transaction
```

### Phase 5: Consultation
```
Client → GET /api/v1/ao/{id}/metier
  ↓
Response: Données structurées
```

---

## 🎯 Endpoints API

### Appels d'Offres
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/v1/ao` | Créer AO + upload documents |
| GET | `/api/v1/ao` | Lister AOs (filtres, pagination) |
| GET | `/api/v1/ao/{id}` | Détails AO |
| GET | `/api/v1/ao/{id}/status` | Statut AO |
| POST | `/api/v1/ao/{id}/documents` | Ajouter documents |
| GET | `/api/v1/ao/{id}/documents` | Lister documents |
| GET | `/api/v1/ao/{id}/extraction` | JSON OCR brut |
| GET | `/api/v1/ao/{id}/metier` | Données métier structurées |

### Health Checks
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/health` | État global |
| GET | `/health/db` | État PostgreSQL |
| GET | `/health/filesystem` | État input/output/ |
| GET | `/health/watchdog` | État Watchdog service |

### Documentation Auto
| Route | Description |
|-------|-------------|
| `/docs` | Swagger UI (interactive) |
| `/redoc` | ReDoc (documentation) |

---

## 🗄️ Modèles Base de Données

### AppelOffre (table centrale)
```python
id: UUID (PK)
ao_number: String (unique, nullable)
status: Enum (uploaded, processing, completed, failed, timeout)
created_at, updated_at: DateTime
input_path, output_path: String
total_documents, total_size_bytes: Integer
processing_duration_ms: Integer
error_message, error_type: String (nullable)
retry_count: Integer

Relations:
  - documents (1-to-many)
  - extraction (1-to-1)
  - donnees_metier (1-to-1)
  - audit_logs (1-to-many)
```

### Document
```python
id: UUID (PK)
appel_offre_id: UUID (FK)
filename, original_filename: String
filepath: String
mime_type: String
size_bytes: BigInteger
checksum_sha256: String (unique)
document_type: Enum (rc, cps, avis, annexe)
uploaded_at: DateTime
```

### ExtractionOCR
```python
id: UUID (PK)
appel_offre_id: UUID (FK, unique)
raw_json: JSONB (JSON complet validé)
validation_errors: JSONB (erreurs Pydantic)
extracted_at: DateTime
ocr_version, llm_model: String
confidence_score: Float
```

### DonneesMetier (données structurées)
```python
id: UUID (PK)
appel_offre_id: UUID (FK, unique)

# Champs scalaires
client, numero_ao, objet: String
mode_passation, type_ao, type_contrat: String
date_publication, date_remise_plis, date_ouverture: Date
cautionnement_provisoire_montant: Decimal
visite_obligatoire: Boolean
...

# JSONB (structures complexes)
documents_requis: JSONB
enveloppes: JSONB (env1, env2, env3)
profils_exiges: JSONB
criteres_jugement: JSONB
clauses_eliminatoires: JSONB
```

### AuditLog
```python
id: UUID (PK)
appel_offre_id: UUID (FK, nullable)
action: String (ao.created, ao.completed, etc.)
status_before, status_after: String
details: JSONB
error_message, stack_trace: String
duration_ms: Integer
created_at: DateTime
```

---

## 📊 Métriques & Monitoring

### Logs Structurés
```json
{
  "timestamp": "2026-01-02T10:30:45.123Z",
  "level": "INFO",
  "logger": "app.services.parser_service",
  "ao_id": "123e4567-...",
  "action": "json.parsed",
  "duration_ms": 450
}
```

### Health Checks
- `/health` - Global
- `/health/db` - PostgreSQL connexion
- `/health/filesystem` - Accès input/output/
- `/health/watchdog` - Service actif

### Métriques (optionnel)
- Prometheus: `:9090/metrics`
- Nombre AO/heure
- Durée traitement moyenne
- Taux succès/échec

---

## 🧪 Tests

### Exécution
```bash
# Tests unitaires
pytest tests/test_services/

# Tests API
pytest tests/test_api/

# Tests intégration
pytest tests/test_integration/

# Tous avec coverage
pytest --cov=app --cov-report=html
```

### Fixtures Principales
- `db_session` - Session DB test
- `client` - Client HTTP async
- `sample_pdf_path` - Fichier PDF mock
- `sample_json_ocr` - JSON OCR valide

---

## 🔐 Sécurité

### Validation Fichiers
- Magic bytes (libmagic)
- Extension whitelist (.pdf)
- Taille max (50MB)
- MIME type strict

### API
- CORS configuré
- Rate limiting (100 req/min)
- Validation Pydantic stricte
- Exception handlers centralisés

### Base de Données
- Prepared statements (SQLAlchemy)
- Transactions atomiques
- Pool connexions
- Query timeout

---

## 📦 Déploiement

### Docker (recommandé)
```bash
docker-compose up -d
```

Services:
- `backend` - FastAPI (port 8000)
- `postgres` - PostgreSQL 16 (port 5432)
- `adminer` - DB UI (port 8080)

### Manuel
1. Installation dépendances
2. Configuration `.env`
3. Migrations DB
4. Systemd service
5. Nginx reverse proxy
6. SSL (Let's Encrypt)

Voir **[DEPLOYMENT.md](DEPLOYMENT.md)** pour détails complets.

---

## 📞 Support

### Documentation
- Architecture: [ARCHITECTURE.md](ARCHITECTURE.md)
- Démarrage: [QUICKSTART.md](QUICKSTART.md)
- Déploiement: [DEPLOYMENT.md](DEPLOYMENT.md)

### API Interactive
- Swagger: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### Exemple Code
- [example_client.py](example_client.py) - Client Python complet

---

**Version:** 1.0.0  
**Dernière mise à jour:** 2026-01-02  
**Auteur:** Architecte Backend Senior
