# Backend API - Système de Gestion d'Appels d'Offres

## 📋 Vue d'ensemble

Backend FastAPI pour la gestion des appels d'offres avec extraction automatique de données via OCR et IA. Le système permet l'upload de documents PDF, leur traitement automatique, et la gestion complète du cycle de vie d'un appel d'offres.

## 🏗️ Architecture

### Composants principaux

```
┌──────────────┐         ┌──────────────┐         ┌─────────────┐
│   Frontend   │────────▶│ FastAPI API  │────────▶│ PostgreSQL  │
│   React/TS   │         │   Backend    │         │   Database  │
└──────────────┘         └──────────────┘         └─────────────┘
                               │
                               ▼
                        ┌─────────────────┐
                        │   Filesystem    │
                        │   data/         │
                        │   ├── input/    │
                        │   ├── output/   │
                        │   ├── ocr/      │
                        │   └── archive/  │
                        └─────────────────┘
```

### Flux de données

1. **Upload de documents**
   - Client upload des PDFs via `POST /api/appels-offres/upload`
   - Backend stocke dans `data/input/ao_{UUID}/`
   - Enregistrement créé en base avec statut `uploaded`

2. **Traitement OCR/IA** (Agent externe)
   - Agent watcher détecte les nouveaux dossiers
   - Extraction OCR et analyse IA
   - Résultat JSON dans `data/ocr/ao_{UUID}/extraction.json`

3. **Parsing et validation**
   - Backend parse le JSON d'extraction
   - Validation avec schémas Pydantic
   - Stockage des données structurées en base

4. **Consultation et édition**
   - Frontend affiche les données extraites
   - Modification inline des champs (date, budget, etc.)
   - Sauvegarde via `PATCH /api/appels-offres/{id}/json-data`

## 📁 Structure du projet

```
backend/
├── app/
│   ├── main.py              # Point d'entrée FastAPI
│   ├── config.py            # Configuration
│   ├── database.py          # Connexion PostgreSQL
│   │
│   ├── api/v1/              # Endpoints REST
│   │   ├── appels_offres.py # Gestion des AO
│   │   └── documents.py     # Gestion des documents
│   │
│   ├── models/              # Modèles SQLAlchemy
│   │   ├── ao.py            # AppelOffre
│   │   ├── extraction.py    # ExtractionOCR
│   │   └── metier.py        # DonneesMetier
│   │
│   ├── schemas/             # Schémas Pydantic
│   │   ├── ao.py
│   │   ├── extraction.py
│   │   └── metier.py
│   │
│   └── services/            # Logique métier
│       ├── ao_service.py
│       ├── parser_service.py
│       └── upload_service.py
│
├── alembic/                 # Migrations DB
├── tests/                   # Tests
├── requirements.txt
└── .env
```

## 🚀 Installation rapide

### 1. Prérequis

- Python 3.11+
- PostgreSQL 14+
- pip ou poetry

### 2. Installation

```bash
# Cloner le projet
cd backend

# Créer un environnement virtuel
python -m venv venv
source venv/bin/activate  # Linux/Mac
# ou
venv\Scripts\activate     # Windows

# Installer les dépendances
pip install -r requirements.txt
```

### 3. Configuration

Créer un fichier `.env` à la racine du dossier `backend/` :

```env
# Application
APP_NAME=AO Backend
APP_VERSION=1.0.0
ENVIRONMENT=development

# Database
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/ao_db

# Filesystem
INPUT_DIR=../data/input
OUTPUT_DIR=../data/output
OCR_DIR=../data/ocr
ARCHIVE_DIR=../data/archive

# CORS
CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]

# Upload limits
MAX_FILE_SIZE=52428800  # 50MB
MAX_FILES_PER_UPLOAD=10
```

### 4. Base de données

```bash
# Créer la base de données
createdb ao_db

# Exécuter les migrations
alembic upgrade head
```

### 5. Démarrage

```bash
# Mode développement avec hot-reload
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Mode production
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

Le backend sera accessible sur `http://localhost:8000`
- Documentation API: `http://localhost:8000/docs`
- API alternative: `http://localhost:8000/redoc`

## 📡 API Endpoints

### Appels d'Offres

#### Upload de documents
```http
POST /api/appels-offres/upload
Content-Type: multipart/form-data

files: [file1.pdf, file2.pdf, ...]
publication_date: "2026-01-27" (optional)
publication_heure: "10:00" (optional)
```

#### Lister les AO
```http
GET /api/appels-offres
Response: {
  "data": [
    {
      "id": "uuid",
      "title": "...",
      "client": "...",
      "date_limite_depot": "2026-01-27",
      "status": "brouillon",
      "json_data": {...}
    }
  ]
}
```

#### Récupérer un AO par ID
```http
GET /api/appels-offres/{ao_id}
```

#### Récupérer un AO par numéro
```http
GET /api/appels-offres/numero/{numero_ao}
```

#### Mettre à jour un AO
```http
PUT /api/appels-offres/{ao_id}
Body: {
  "status": "en_preparation",
  "json_data": {...}
}
```

#### Mettre à jour une valeur JSON spécifique
```http
PATCH /api/appels-offres/{ao_id}/json-data
Body: {
  "path": "informations_generales.dates.ouverture_plis.date",
  "value": "2026-01-27"
}
```

Exemples de `path` modifiables :
- `informations_generales.dates.ouverture_plis.date`
- `informations_generales.dates.ouverture_plis.heure`
- `informations_generales.budget_previsionnel`
- `conditions_financieres.cautionnement_provisoire.montant`
- `conditions_financieres.cautionnement_provisoire.exige`

#### Mettre à jour le statut
```http
PATCH /api/appels-offres/{ao_id}/status
Body: {
  "status": "en_preparation"
}
```

#### Supprimer un AO
```http
DELETE /api/appels-offres/{ao_id}
```

#### Récupérer les documents originaux
```http
GET /api/appels-offres/{ao_id}/original-documents
Response: {
  "data": [
    {
      "name": "document.pdf",
      "size": 1234567,
      "url": "/api/appels-offres/{ao_id}/original-documents/document.pdf"
    }
  ]
}
```

### Documents

#### Upload de fichier pour document requis
```http
POST /api/documents/{ao_id}/upload
Content-Type: multipart/form-data

file: document.pdf
enveloppe: "administrative"
section_id: "section_1"
document_index: 0
```

#### Supprimer un fichier
```http
DELETE /api/documents/{ao_id}/file
Body: {
  "enveloppe": "administrative",
  "section_id": "section_1",
  "document_index": 0
}
```

### Health Check

```http
GET /health
Response: {
  "status": "healthy",
  "timestamp": "2026-01-07T10:00:00"
}
```

## 🗄️ Modèles de données

### AppelOffre

```python
{
  "id": str,                    # UUID
  "ao_number": str,             # Numéro AO unique
  "status": str,                # processing status
  "business_status": str,       # business status (brouillon, en_preparation, etc.)
  "input_path": str,            # Chemin vers input/
  "total_documents": int,
  "total_size_bytes": int,
  "error_message": str,
  "created_at": datetime,
  "updated_at": datetime
}
```

### ExtractionOCR

```python
{
  "id": int,
  "appel_offre_id": str,        # FK vers AppelOffre
  "raw_json": dict,             # JSON brut extrait
  "validation_errors": dict,
  "processed_at": datetime
}
```

### Statuts disponibles

**Processing Status** (technique):
- `uploaded` - Documents uploadés
- `processing` - En cours de traitement OCR
- `completed` - Traitement terminé
- `failed` - Erreur de traitement

**Business Status** (métier):
- `brouillon` - Dossier en préparation
- `en_preparation` - Documents en cours de constitution
- `soumis` - Dossier soumis
- `en_evaluation` - En cours d'évaluation
- `gagne` - Appel d'offre Appouvé
- `perdu` - Appel d'offre perdu
- `abandonne` - Abandon

## 🔧 Configuration avancée

### Variables d'environnement complètes

```env
# Application
APP_NAME=AO Backend
APP_VERSION=1.0.0
ENVIRONMENT=production

# API
API_V1_PREFIX=/api
CORS_ORIGINS=["http://localhost:5173"]

# Database
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/ao_db

# Filesystem
INPUT_DIR=../data/input
OUTPUT_DIR=../data/output
OCR_DIR=../data/ocr
ARCHIVE_DIR=../data/archive

# Upload
MAX_FILE_SIZE=52428800  # 50MB
MAX_FILES_PER_UPLOAD=10
ALLOWED_EXTENSIONS=[".pdf"]

# Logging
LOG_LEVEL=INFO
LOG_FORMAT=json
```

## 🧪 Tests

```bash
# Tous les tests
pytest

# Avec coverage
pytest --cov=app --cov-report=html

# Tests spécifiques
pytest tests/test_api/
pytest tests/test_services/
```

## 📊 Structure JSON d'extraction

Les données extraites suivent ce schéma :

```json
{
  "informations_generales": {
    "objet": "string",
    "client": "string",
    "budget_previsionnel": "string",
    "dates": {
      "ouverture_plis": {
        "date": "YYYY-MM-DD",
        "heure": "HH:MM:SS"
      }
    }
  },
  "conditions_financieres": {
    "cautionnement_provisoire": {
      "exige": boolean,
      "montant": number
    },
    "cautionnement_definitif": {
      "exige": boolean,
      "pourcentage": number
    }
  },
  "documents_requis": {
    "enveloppes": [
      {
        "nom": "Administrative",
        "sections": [
          {
            "titre": "string",
            "documents": [
              {
                "nom": "string",
                "obligatoire": boolean,
                "uploaded": boolean,
                "file_path": "string"
              }
            ]
          }
        ]
      }
    ]
  }
}
```

## 🔐 Sécurité

- **Validation stricte** des fichiers (MIME type, taille, extension)
- **CORS** configuré pour le frontend
- **Validation Pydantic** sur tous les inputs API
- **Transactions DB** atomiques avec rollback
- **Logs structurés** pour audit

## 🐛 Debugging

### Logs

```bash
# Voir les logs en temps réel
tail -f logs/app.log

# Logs de l'application
cat logs/app.log | grep ERROR

# Logs PostgreSQL
tail -f /var/log/postgresql/postgresql-14-main.log
```

### Vérifications santé

```bash
# Health check
curl http://localhost:8000/health

# Documentation API
curl http://localhost:8000/docs
```

## 📦 Déploiement

### Docker

```bash
# Build
docker build -t ao-backend .

# Run
docker run -p 8000:8000 \
  -e DATABASE_URL=postgresql+asyncpg://... \
  ao-backend
```

### Docker Compose

```bash
docker-compose up -d
```

## 🤝 Contribution

1. Créer une branche feature
2. Faire les modifications
3. Ajouter des tests
4. Créer une Pull Request

## 📞 Support

Pour tout problème :
1. Vérifier les logs (`logs/app.log`)
2. Consulter la documentation API (`/docs`)
3. Vérifier la connexion DB et filesystem
4. Vérifier les variables d'environnement

## 📄 Licence

MIT
