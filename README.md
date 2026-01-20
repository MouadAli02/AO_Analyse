# 🚀 Agent OCR AI - Plateforme de Gestion d'Appels d'Offres

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.11+-blue.svg" alt="Python">
  <img src="https://img.shields.io/badge/Node.js-18+-green.svg" alt="Node.js">
  <img src="https://img.shields.io/badge/FastAPI-0.109+-teal.svg" alt="FastAPI">
  <img src="https://img.shields.io/badge/React-19+-61DAFB.svg" alt="React">
  <img src="https://img.shields.io/badge/PostgreSQL-14+-336791.svg" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/TailwindCSS-4+-38B2AC.svg" alt="TailwindCSS">
  <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License">
</p>

**Agent OCR AI** est une plateforme complète d'automatisation pour l'analyse documentaire des appels d'offres (AO). Elle combine l'intelligence artificielle, l'OCR avancé et une interface utilisateur moderne pour transformer des documents PDF en données structurées exploitables.

---

## 📋 Table des matières

- [🎯 Fonctionnalités](#-fonctionnalités)
- [🏗️ Architecture](#️-architecture)
- [📁 Structure du Projet](#-structure-du-projet)
- [🛠️ Prérequis](#️-prérequis)
- [🚀 Installation](#-installation)
- [⚙️ Configuration](#️-configuration)
- [▶️ Démarrage](#️-démarrage)
- [📖 API Documentation](#-api-documentation)
- [🔐 Authentification](#-authentification)
- [🧪 Tests](#-tests)
- [🐳 Docker](#-docker)
- [📊 Monitoring](#-monitoring)
- [🤝 Contribution](#-contribution)
- [📄 Licence](#-licence)

---

## 🎯 Fonctionnalités

### 📄 Gestion Documentaire
- **Upload multi-fichiers** : Import de PDFs d'appels d'offres par glisser-déposer
- **Traitement OCR automatisé** : Extraction de texte via PaddleOCR ou EasyOCR
- **Analyse IA intelligente** : Structuration des données via LLM (OpenRouter/Gemini)
- **Post-traitement robuste** : Auto-correction des JSON partiels

### 🎨 Interface Utilisateur
- **Dashboard interactif** : Vue Kanban pour le suivi des AO
- **Recherche et filtres** : Recherche avancée par statut, date, budget
- **Vue détaillée** : Affichage structuré par enveloppes (Admin, Technique, Financière)
- **Édition inline** : Modification directe des données extraites
- **Export** : Téléchargement des documents et données

### 🔐 Sécurité & Authentification
- **Google OAuth2** : Connexion sécurisée via compte Google
- **JWT Tokens** : Authentification stateless avec refresh tokens
- **Contrôle d'accès** : Whitelist par domaine/email
- **Gestion des rôles** : Admin, Utilisateur standard
- **Approbation manuelle** : Validation des nouveaux comptes

### ⚡ Performance & Fiabilité
- **Traitement asynchrone** : API non-bloquante avec FastAPI
- **Watchdog temps réel** : Détection automatique des résultats
- **Rate limiting** : Protection contre les abus
- **Logs structurés** : Traçabilité complète des opérations

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                              ARCHITECTURE GLOBALE                          │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│   ┌──────────────┐      ┌──────────────┐      ┌──────────────┐            │
│   │   Frontend   │─────▶│ FastAPI API  │─────▶│  PostgreSQL  │            │
│   │  React + TS  │      │   Backend    │      │   Database   │            │
│   │ Port: 3000   │      │  Port: 8000  │      │  Port: 5432  │            │
│   └──────────────┘      └──────────────┘      └──────────────┘            │
│          │                     │                     ▲                     │
│          │                     ▼                     │                     │
│          │              ┌─────────────┐              │                     │
│          │              │  Filesystem │              │                     │
│          │              │   data/     │              │                     │
│          │              └─────────────┘              │                     │
│          │                     │                     │                     │
│          │                     ▼                     │                     │
│          │              ┌─────────────┐      ┌──────┴──────┐              │
│          │              │ Agent OCR   │─────▶│  Watchdog   │              │
│          │              │  + IA/LLM   │      │  Service    │              │
│          │              └─────────────┘      └─────────────┘              │
│          │                                                                 │
└──────────────────────────────────────────────────────────────────────────┘
```

### Flux de Données

```
1. UPLOAD          Frontend ────▶ API Backend ────▶ data/input/ao_{uuid}/
                                       │
                                       ▼
                              Création AO en DB (status: uploaded)

2. TRAITEMENT      Agent OCR surveille data/input/
                              │
                              ▼
                   OCR extraction ────▶ data/ocr/ao_{uuid}/
                              │
                              ▼
                   Analyse IA ────▶ data/output/ao_{uuid}.json

3. PARSING         Watchdog détecte le JSON
                              │
                              ▼
                   Parser ────▶ Validation ────▶ Stockage DB

4. CONSULTATION    Frontend affiche données depuis DB
                              │
                              ▼
                   Édition ────▶ PATCH API ────▶ Update DB
```

---

## 📁 Structure du Projet

```
agent-ocr-ai/
│
├── 📂 backend/                    # API FastAPI
│   ├── app/
│   │   ├── main.py               # Point d'entrée FastAPI
│   │   ├── config.py             # Configuration centralisée
│   │   ├── database.py           # Connexion PostgreSQL
│   │   ├── api/v1/               # Endpoints REST
│   │   │   ├── auth.py           # Authentification Google OAuth
│   │   │   ├── ao.py             # Gestion des appels d'offres
│   │   │   ├── documents.py      # Upload/Download documents
│   │   │   ├── admin.py          # Administration utilisateurs
│   │   │   └── health.py         # Health checks
│   │   ├── models/               # Modèles SQLAlchemy
│   │   ├── schemas/              # Schémas Pydantic
│   │   └── services/             # Logique métier
│   │       ├── watchdog_service.py
│   │       ├── parser_service.py
│   │       └── jwt_service.py
│   ├── alembic/                  # Migrations DB
│   ├── tests/                    # Tests unitaires
│   └── requirements.txt
│
├── 📂 aoo-gouvernance/           # Frontend React
│   ├── components/
│   │   ├── AODashboard.tsx       # Dashboard principal
│   │   ├── AODetail.tsx          # Vue détaillée AO
│   │   ├── EnvelopeCard.tsx      # Cartes enveloppes
│   │   ├── LoginPage.tsx         # Authentification
│   │   └── AdminUsersPage.tsx    # Gestion utilisateurs
│   ├── services/
│   │   └── api.ts                # Client API
│   ├── hooks/
│   │   └── useAO.ts              # Hook données AO
│   └── types.ts                  # Types TypeScript
│
├── 📂 src/                       # Agent OCR/IA
│   ├── orchestrator/
│   │   └── ao_agent.py           # Orchestrateur principal
│   ├── services/
│   │   ├── ocr/
│   │   │   ├── engine.py         # Moteur PaddleOCR
│   │   │   └── worker.py         # Worker OCR parallélisé
│   │   └── analysis/
│   │       ├── engine.py         # Moteur OpenRouter
│   │       ├── engine2_1.py      # Moteur Gemini
│   │       └── prompts.py        # Templates prompts IA
│   ├── config/
│   │   └── settings.py           # Configuration agent
│   └── infrastructure/
│       ├── filesystem.py         # Utilitaires fichiers
│       └── logging.py            # Configuration logs
│
├── 📂 data/                      # Données (gitignored)
│   ├── input/                    # PDFs uploadés
│   ├── ocr/                      # Résultats OCR
│   ├── output/                   # JSON analysés
│   ├── archive/                  # Archives traitées
│   └── temp/                     # Fichiers temporaires
│
├── 📂 logs/                      # Logs applicatifs
│
├── docker-compose.yml            # Orchestration Docker
├── requirements.txt              # Dépendances Agent OCR
└── README.md                     # Ce fichier
```

---

## 🛠️ Prérequis

| Composant | Version | Description |
|-----------|---------|-------------|
| **Python** | 3.11+ | Backend API + Agent OCR |
| **Node.js** | 18+ | Frontend React |
| **PostgreSQL** | 14+ | Base de données |
| **Git** | 2.30+ | Gestion de versions |
| **Docker** | 24+ | Déploiement (optionnel) |

---

## 🚀 Installation

### 1️⃣ Cloner le Projet

```bash
git clone https://github.com/votre-repo/agent-ocr-ai.git
cd agent-ocr-ai
```

### 2️⃣ Backend FastAPI

```bash
cd backend

# Créer l'environnement virtuel
python -m venv venv

# Activer l'environnement
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Installer les dépendances
pip install -r requirements.txt
```

### 3️⃣ Agent OCR/IA

```bash
cd ..  # Retour à la racine

# Installer les dépendances de l'agent
pip install -r requirements.txt

# Note: PaddleOCR nécessite des dépendances système
# Voir la documentation PaddleOCR pour votre OS
```

### 4️⃣ Frontend React

```bash
cd aoo-gouvernance

# Installer les dépendances
npm install
```

### 5️⃣ Base de Données

```bash
# Créer la base de données
createdb ao_system

# Exécuter les migrations
cd backend
alembic upgrade head
```

---

## ⚙️ Configuration

### Backend `.env`

Créez `backend/.env` :

```env
# === Application ===
APP_NAME=AO Backend System
APP_VERSION=1.0.0
ENVIRONMENT=development

# === API ===
API_V1_PREFIX=/api/v1
CORS_ORIGINS=["http://localhost:3000","http://localhost:5173"]

# === Database PostgreSQL ===
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/ao_system
DATABASE_POOL_SIZE=20
DATABASE_MAX_OVERFLOW=10

# === Filesystem Paths ===
INPUT_DIR=../data/input
OUTPUT_DIR=../data/output
OCR_DIR=../data/ocr
ARCHIVE_DIR=../data/archive

# === Upload Configuration ===
MAX_FILE_SIZE=52428800  # 50MB
MAX_FILES_PER_AO=10
ALLOWED_EXTENSIONS=[".pdf"]

# === Watchdog ===
WATCHDOG_ENABLED=true
FILE_STABILITY_DELAY=2
POLLING_INTERVAL=30

# === Security ===
SECRET_KEY=your-super-secret-key-change-in-production
JWT_SECRET_KEY=your-jwt-secret-key-32-bytes-min
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# === Google OAuth2 ===
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback
FRONTEND_URL=http://localhost:3000

# === Access Control ===
ALLOWED_DOMAINS=votreentreprise.com
ALLOWED_EMAILS=admin@example.com

# === Logging ===
LOG_LEVEL=INFO
LOG_FORMAT=json
```

### Frontend `.env`

Créez `aoo-gouvernance/.env` :

```env
VITE_API_URL=http://localhost:8000
```

### Agent OCR `.env`

Créez `.env` à la racine :

```env
# === OCR Engine ===
OCR_ENGINE=paddleocr  # paddleocr ou easyocr

# === Analysis Engine ===
ANALYSIS_ENGINE=openrouter  # openrouter ou gemini

# === API Keys ===
OPENROUTER_API_KEY=your-openrouter-api-key
GEMINI_API_KEY=your-gemini-api-key
```

---

## ▶️ Démarrage

### Mode Développement

**Terminal 1 - Backend API :**
```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 2 - Frontend :**
```bash
cd aoo-gouvernance
npm run dev
```

**Terminal 3 - Agent OCR (optionnel) :**
```bash
python -m src.cli.main watch
```

### Accès

| Service | URL |
|---------|-----|
| **Frontend** | http://localhost:3000 |
| **API Backend** | http://localhost:8000 |
| **API Docs (Swagger)** | http://localhost:8000/docs |
| **API Docs (ReDoc)** | http://localhost:8000/redoc |

---

## 📖 API Documentation

### Endpoints Principaux

#### Authentification
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| `GET` | `/api/v1/auth/google/login` | Redirection OAuth Google |
| `GET` | `/api/v1/auth/google/callback` | Callback OAuth |
| `GET` | `/api/v1/auth/me` | Utilisateur courant |

#### Appels d'Offres
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| `GET` | `/api/v1/appels-offres` | Liste des AO |
| `GET` | `/api/v1/appels-offres/{id}` | Détail d'un AO |
| `POST` | `/api/v1/appels-offres/upload` | Upload documents |
| `PATCH` | `/api/v1/appels-offres/{id}` | Mise à jour AO |
| `PATCH` | `/api/v1/appels-offres/{id}/json-data` | Mise à jour données JSON |
| `DELETE` | `/api/v1/appels-offres/{id}` | Suppression AO |

#### Documents
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| `GET` | `/api/v1/documents/{ao_id}` | Liste documents AO |
| `GET` | `/api/v1/documents/{ao_id}/download/{filename}` | Téléchargement |
| `GET` | `/api/v1/documents/{ao_id}/preview/{filename}` | Aperçu PDF |

#### Administration
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| `GET` | `/api/v1/admin/users` | Liste utilisateurs |
| `PATCH` | `/api/v1/admin/users/{id}/approve` | Approuver utilisateur |
| `DELETE` | `/api/v1/admin/users/{id}` | Supprimer utilisateur |

---

## 🔐 Authentification

### Configuration Google OAuth2

1. Accédez à [Google Cloud Console](https://console.cloud.google.com/)
2. Créez un projet ou sélectionnez-en un existant
3. Activez l'API Google+ ou People API
4. Configurez l'écran de consentement OAuth
5. Créez des identifiants OAuth 2.0 (Application Web)
6. Ajoutez les URIs de redirection :
   - `http://localhost:8000/api/v1/auth/google/callback` (dev)
   - `https://votre-domaine.com/api/v1/auth/google/callback` (prod)

### Flux d'Authentification

```
1. Utilisateur clique "Se connecter avec Google"
2. Redirection vers Google OAuth
3. Utilisateur autorise l'application
4. Google redirige vers /callback avec le code
5. Backend échange le code contre un token
6. Backend crée/met à jour l'utilisateur en DB
7. Backend génère un JWT
8. Redirection vers le frontend avec le JWT
```

---

## 🧪 Tests

```bash
cd backend

# Exécuter tous les tests
pytest

# Avec couverture
pytest --cov=app --cov-report=html

# Tests spécifiques
pytest tests/test_api/
pytest tests/test_services/
```

---

## 🐳 Docker

### Lancement avec Docker Compose

```bash
# Construire et démarrer tous les services
docker-compose up -d --build

# Voir les logs
docker-compose logs -f

# Arrêter
docker-compose down
```

### Services Docker

| Service | Port | Description |
|---------|------|-------------|
| `backend` | 8000 | API FastAPI |
| `frontend` | 3000 | App React |
| `postgres` | 5432 | Base de données |
| `redis` | 6379 | Cache (optionnel) |

---

## 📊 Monitoring

### Logs

Les logs sont structurés en JSON et stockés dans :
- `backend/logs/app.log` - Logs API
- `logs/agent.log` - Logs Agent OCR

### Health Check

```bash
curl http://localhost:8000/api/v1/health
```

Réponse :
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "database": "connected",
  "watchdog": "running"
}
```

---

## 🤝 Contribution

1. **Fork** le projet
2. Créez une branche feature : `git checkout -b feature/ma-feature`
3. Committez vos changements : `git commit -m 'Add: ma feature'`
4. Poussez la branche : `git push origin feature/ma-feature`
5. Ouvrez une **Pull Request**

### Conventions

- **Commits** : [Conventional Commits](https://www.conventionalcommits.org/)
- **Code Python** : Black + Ruff
- **Code TypeScript** : ESLint + Prettier

---

## 📄 Licence

Ce projet est sous licence **MIT**. Voir le fichier [LICENSE](LICENSE) pour plus de détails.

---

## 🙏 Remerciements

- [FastAPI](https://fastapi.tiangolo.com/) - Framework API
- [React](https://react.dev/) - Framework UI
- [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) - Moteur OCR
- [OpenRouter](https://openrouter.ai/) - API LLM
- [TailwindCSS](https://tailwindcss.com/) - Framework CSS

---

<p align="center">
  Développé avec ❤️ pour automatiser l'analyse des appels d'offres
</p>
