# Backend FastAPI - Système de Gestion d'Appels d'Offres

## Architecture

Ce backend s'intègre avec le watcher OCR-IA existant via le filesystem sans aucune modification du watcher.

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Client    │────────▶│ FastAPI API  │────────▶│ PostgreSQL  │
│  Frontend   │         │   Backend    │         │   Database  │
└─────────────┘         └──────────────┘         └─────────────┘
                               │
                               ▼
                        ┌─────────────────┐
                        │   Filesystem    │
                        │   input/  ←─────┼───┐
                        │   output/ ──────┼───┤
                        └─────────────────┘   │
                               ▲              │
                               │              │
                        ┌──────────────┐      │
                        │   Watchdog   │      │
                        │   Detector   │      │
                        └──────────────┘      │
                                              │
                        ┌─────────────────────┘
                        │
                        ▼
                  ┌──────────────┐
                  │ Watcher OCR  │
                  │ (BLACK BOX)  │
                  │ NON MODIFIE  │
                  └──────────────┘
```

## Flux de données

1. **Upload** (Client → Backend):
   - POST /api/v1/ao avec fichiers PDF
   - Backend crée `input/ao_{ID}/` et copie les fichiers
   - Statut: `uploaded` → `processing`

2. **Traitement** (Watcher autonome):
   - Watcher détecte `input/ao_{ID}/`
   - Traite les documents (OCR + IA)
   - Génère `output/ao_{ID}.json`

3. **Détection** (Watchdog → Backend):
   - Watchdog détecte création `output/ao_{ID}.json`
   - Trigger parsing automatique

4. **Validation** (Backend):
   - Parse et valide le JSON
   - Extrait données structurées
   - Persiste dans PostgreSQL
   - Statut: `completed` ou `failed`

## Structure du projet

```
backend/
├── alembic/              # Migrations DB
├── app/
│   ├── __init__.py
│   ├── main.py          # Point d'entrée FastAPI
│   ├── config.py        # Configuration
│   ├── database.py      # Connexion PostgreSQL
│   │
│   ├── api/             # Endpoints REST
│   │   ├── __init__.py
│   │   ├── v1/
│   │   │   ├── __init__.py
│   │   │   ├── ao.py           # Endpoints AO
│   │   │   ├── documents.py    # Endpoints documents
│   │   │   ├── extraction.py   # Endpoints données extraites
│   │   │   └── health.py       # Health checks
│   │   └── dependencies.py     # Dependencies injection
│   │
│   ├── models/          # Modèles SQLAlchemy
│   │   ├── __init__.py
│   │   ├── ao.py
│   │   ├── document.py
│   │   ├── extraction.py
│   │   └── audit.py
│   │
│   ├── schemas/         # Schémas Pydantic
│   │   ├── __init__.py
│   │   ├── ao.py
│   │   ├── document.py
│   │   ├── extraction.py    # Schéma OCR validé
│   │   └── metier.py        # Données métier
│   │
│   ├── services/        # Logique métier
│   │   ├── __init__.py
│   │   ├── ao_service.py
│   │   ├── upload_service.py
│   │   ├── parser_service.py
│   │   ├── validation_service.py
│   │   └── watchdog_service.py
│   │
│   ├── core/            # Utilitaires core
│   │   ├── __init__.py
│   │   ├── logging.py
│   │   ├── security.py
│   │   └── exceptions.py
│   │
│   └── utils/           # Helpers
│       ├── __init__.py
│       ├── filesystem.py
│       └── validators.py
│
├── tests/
│   ├── __init__.py
│   ├── conftest.py
│   ├── test_api/
│   ├── test_services/
│   └── test_integration/
│
├── .env.example
├── alembic.ini
├── pyproject.toml
└── README.md
```

## Installation

### 1. Prérequis
- Python 3.11+
- PostgreSQL 16
- Système de fichiers accessible (input/ et output/)

### 2. Installation dépendances

```bash
cd backend
pip install -r requirements.txt
```

### 3. Configuration

```bash
cp .env.example .env
# Éditer .env avec vos configurations
```

### 4. Base de données

```bash
# Créer la base de données
createdb ao_system

# Exécuter migrations
alembic upgrade head
```

### 5. Démarrage

```bash
# Mode développement
uvicorn app.main:app --reload --port 8000

# Mode production
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker
```

## API Endpoints

### Appels d'Offres

- `POST /api/v1/ao` - Créer un AO et uploader documents
- `GET /api/v1/ao/{ao_id}` - Récupérer un AO
- `GET /api/v1/ao` - Lister les AOs (avec filtres)
- `GET /api/v1/ao/{ao_id}/status` - Statut d'un AO

### Documents

- `POST /api/v1/ao/{ao_id}/documents` - Ajouter des documents
- `GET /api/v1/ao/{ao_id}/documents` - Lister documents d'un AO

### Données extraites

- `GET /api/v1/ao/{ao_id}/extraction` - JSON OCR brut validé
- `GET /api/v1/ao/{ao_id}/metier` - Données métier structurées

### Audit

- `GET /api/v1/ao/{ao_id}/logs` - Logs audit d'un AO
- `GET /api/v1/audit` - Logs globaux

### Health

- `GET /health` - État global du système
- `GET /health/db` - État PostgreSQL
- `GET /health/filesystem` - État filesystem (input/output)

## Variables d'environnement

```env
# Application
APP_NAME=AO Backend
APP_VERSION=1.0.0
ENVIRONMENT=production

# API
API_V1_PREFIX=/api/v1
CORS_ORIGINS=["http://localhost:3000"]

# Database
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/ao_system

# Filesystem
INPUT_DIR=../data/input
OUTPUT_DIR=../data/output
ARCHIVE_DIR=../data/archive

# Upload
MAX_FILE_SIZE=52428800  # 50MB
MAX_FILES_PER_AO=10
ALLOWED_EXTENSIONS=[".pdf"]

# Watchdog
WATCHDOG_ENABLED=true
FILE_STABILITY_DELAY=2  # secondes
PARSING_TIMEOUT=300  # 5 minutes
MAX_PROCESSING_TIME=600  # 10 minutes

# Logging
LOG_LEVEL=INFO
LOG_FORMAT=json

# Security
RATE_LIMIT_PER_MINUTE=100
```

## Gestion des erreurs

### Codes de statut

- `uploaded` - Documents uploadés, en attente traitement watcher
- `processing` - Watcher en cours de traitement
- `completed` - Traitement réussi, données en DB
- `failed` - Erreur validation ou parsing
- `timeout` - Dépassement délai (10 min)

### Types d'erreurs

1. **Erreurs upload** (400, 413, 409)
2. **Erreurs validation JSON** (status: failed)
3. **Timeout watcher** (status: timeout)
4. **Erreurs DB** (rollback + retry)

## Monitoring

### Logs structurés

Tous les logs sont en JSON avec:
- `timestamp` (ISO 8601)
- `level` (DEBUG, INFO, WARNING, ERROR)
- `ao_id`
- `action`
- `duration_ms`
- `error_type` (si applicable)

### Métriques

- Nombre AO/heure
- Durée moyenne traitement
- Taux succès/échec
- Latence détection résultats

## Tests

```bash
# Tests unitaires
pytest tests/test_services/

# Tests intégration
pytest tests/test_integration/

# Tests API
pytest tests/test_api/

# Avec coverage
pytest --cov=app --cov-report=html
```

## Déploiement

### Docker

```bash
docker-compose up -d
```

### Systemd (Linux)

```bash
sudo systemctl enable ao-backend
sudo systemctl start ao-backend
```

## Sécurité

- Validation stricte fichiers (MIME type, taille, extension)
- CORS configuré
- Rate limiting (100 req/min)
- Validation Pydantic sur tous les inputs
- Transactions DB avec rollback
- Logs audit complets

## Support

Pour tout problème:
1. Vérifier logs: `tail -f logs/app.log`
2. Vérifier santé: `curl http://localhost:8000/health`
3. Vérifier filesystem: `ls -la data/input data/output`
4. Vérifier DB: logs PostgreSQL
