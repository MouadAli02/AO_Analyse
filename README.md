# Agent OCR AI - Système de Gestion d'Appels d'Offres

Agent OCR AI est une plateforme complète pour l'automatisation de l'analyse documentaire des appels d'offres. Elle combine un backend API (FastAPI), un frontend web (React/TypeScript), et un agent OCR/IA modulaire (Python) pour traiter automatiquement les documents PDF, extraire les données pertinentes via OCR et analyse IA, et gérer le cycle de vie des appels d'offres.

## 🏗️ Architecture technique

```
┌──────────────┐      ┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│   Frontend   │────▶│ FastAPI API  │────▶│ PostgreSQL   │      │   Agent OCR  │
│ React/TS     │     │   Backend    │     │   Database   │◀─────│ Python       │
│ (Port 3000)  │     └──────────────┘     └──────────────┘      │              │
└──────────────┘              │                        ▲        │ OCR Engine   │
                              ▼                        │        │ (Paddle/     │
                       ┌──────────────┐      ┌─────────┴────────┴ EasyOCR)     │
                       │  Filesystem  │      │   Watchdog       │ + Analyse IA │
                       │  data/       │      │   Service        │   (LLM)      │
                       │  ├── input/  │◀─────│                  │              │
                       │  ├── output/ │      └──────────────────┘              │
                       │  ├── ocr/    │                                        │
                       │  └── archive/│                                        │
                       └──────────────┘                                        │
                                                                             └──────────────┘
```

**Flux de données :**
1. **Upload** : Frontend → Backend API → `data/input/ao_{uuid}/`
2. **Traitement** : Agent OCR surveille `input/`, traite OCR/IA → `data/output/ao_{uuid}.json`
3. **Parsing** : Backend Watchdog détecte JSON → parse en base PostgreSQL
4. **Consultation** : Frontend affiche données extraites depuis DB

## ✨ Fonctionnalités principales

- **Upload et gestion de documents** : Interface web pour uploader des PDFs d'appels d'offres
- **Traitement OCR automatisé** : Extraction de texte des PDFs multi-pages avec cache
- **Analyse documentaire IA** : Extraction structurée des données via LLM (OpenRouter ou Gemini)
- **Base de données** : Stockage des appels d'offres et données extraites (PostgreSQL)
- **Surveillance temps réel** : Watchdog pour détection automatique des résultats OCR
- **Interface web moderne** : Frontend React avec Tailwind CSS pour consultation et édition
- **Architecture modulaire** : Ajout facile de nouveaux moteurs OCR/IA
- **Logs détaillés** : Suivi complet des traitements et erreurs
- **Post-traitement robuste** : Auto-correction des JSON partiels

## 📁 Structure du projet

```
agent-ocr-ai/
├── backend/                    # API FastAPI
│   ├── app/
│   │   ├── api/                # Routes API
│   │   ├── core/               # Configuration
│   │   ├── models/             # Modèles de base de données
│   │   ├── schemas/            # Schémas Pydantic
│   │   └── services/           # Services métier
│   ├── alembic/                # Migrations base de données
│   ├── requirements.txt        # Dépendances Python backend
│   ├── Dockerfile              # Containerisation backend
│   └── README.md               # Documentation backend
├── frontend/                   # Application React
│   ├── src/
│   │   ├── components/         # Composants UI
│   │   └── pages/              # Pages de l'application
│   ├── public/                 # Assets statiques
│   ├── package.json            # Dépendances Node.js
│   ├── Dockerfile              # Containerisation frontend
│   └── README.md               # Documentation frontend
├── src/                        # Agent OCR Python
│   ├── cli/                    # Interface en ligne de commande
│   ├── config/                 # Paramètres et configuration
│   ├── domain/                 # Modèles et énumérations
│   ├── infrastructure/         # Fichiers, logs, clients externes
│   ├── orchestrator/           # Orchestration des agents
│   └── services/
│       ├── analysis/           # Moteur d'analyse IA et prompts
│       └── ocr/                # Moteurs OCR et worker
├── data/                       # Données du système
│   ├── input/                  # Documents à traiter
│   ├── output/                 # Résultats JSON
│   ├── ocr/                    # Résultats OCR (TXT)
│   └── archive/                # Archives traitées
├── logs/                       # Logs détaillés
├── requirements.txt            # Dépendances Python agent
├── docker-compose.yml          # Orchestration Docker
├── documentation.md            # Documentation technique
└── README.md                   # Ce fichier
```

## 🛠️ Prérequis

- **Python 3.8+**
- **Node.js 18+**
- **PostgreSQL 13+**
- **Git**

## 🚀 Installation

1. **Cloner le repository** :
   ```bash
   git clone <repository-url>
   cd agent-ocr-ai
   ```

2. **Installer les dépendances Python (Agent)** :
   ```bash
   pip install -r requirements.txt
   ```

3. **Installer les dépendances backend** :
   ```bash
   cd backend
   pip install -r requirements.txt
   cd ..
   ```

4. **Installer les dépendances frontend** :
   ```bash
   cd frontend
   npm install
   cd ..
   ```

5. **Configurer la base de données** :
   - Créer une base PostgreSQL
   - Modifier `backend/.env` avec les credentials DB

6. **Configurer les services externes** :
   - API keys : Ajouter dans `.env` (OpenRouter, Gemini, etc.)

## ▶️ Démarrage de l'application

### Démarrage complet avec Docker (Recommandé)

```bash
docker-compose up --build
```

### Démarrage manuel

1. **Lancer PostgreSQL** (via Docker ou service local)

2. **Initialiser la base de données** :
   ```bash
   cd backend
   alembic upgrade head
   ```

3. **Lancer le backend API** :
   ```bash
   cd backend
   uvicorn app.main:app --reload --port 8000
   ```

4. **Lancer l'agent OCR** :
   ```bash
   python -m src.cli.main --mode watch --interval 30
   ```

5. **Lancer le frontend** :
   ```bash
   cd frontend
   npm run dev
   ```

L'application sera accessible sur :
- Frontend : http://localhost:3000
- Backend API : http://localhost:8000
- Documentation API : http://localhost:8000/docs

## ⚙️ Configuration

### Variables d'environnement (.env)

```env
# Base de données
DATABASE_URL=postgresql://user:password@localhost:5432/ocr_db

# APIs externes
OPENROUTER_API_KEY=your_openrouter_key
GEMINI_API_KEY=your_gemini_key


# Autres
LOG_LEVEL=INFO
OCR_CACHE_DIR=.ocr_cache
```

### Choix du moteur OCR

- **Par défaut** : PaddleOCR (`src/services/ocr/engine.py`)
- **Alternative** : EasyOCR (`src/services/ocr/engine2_0.py`)
- **Personnalisé** : Implémenter une classe avec `extract_text(pdf_path)`

### Choix du moteur IA

- **Par défaut** : OpenRouter (`src/services/analysis/engine.py`)
- **Alternative** : Gemini (`src/services/analysis/engine2_1.py`)

## 📡 API Backend

Le backend expose une API REST complète :

- `POST /api/appels-offres/upload` : Upload de documents
- `GET /api/appels-offres/` : Liste des appels d'offres
- `GET /api/appels-offres/{id}` : Détails d'un appel d'offres
- `PATCH /api/appels-offres/{id}/json-data` : Mise à jour des données extraites

Documentation complète : http://localhost:8000/docs

## 🔧 Développement

### Tests

```bash
# Tests backend
cd backend
pytest

# Tests agent
pytest tests/
```

### Logs et debug

- **Logs applicatifs** : `logs/`
- **Réponses LLM brutes** : `debug_llm_raw.txt`
- **Cache OCR** : `.ocr_cache/` (supprimer pour forcer re-traitement)

## 🤝 Contribution

1. Forker le projet
2. Créer une branche feature (`git checkout -b feature/nouvelle-fonctionnalite`)
3. Commiter les changements (`git commit -am 'Ajout nouvelle fonctionnalité'`)
4. Pousser la branche (`git push origin feature/nouvelle-fonctionnalite`)
5. Ouvrir une Pull Request

## 📄 Licence


## ❓ FAQ

**Q : Comment traiter des fichiers Word ?**
A : Convertir d'abord en PDF avant upload.

**Q : Le traitement OCR est lent ?**
A : Utilisez le cache ou réduisez la résolution des PDFs.

**Q : Comment ajouter un nouveau moteur OCR/IA ?**
A : Créer une classe implémentant l'interface requise dans `src/services/`.

**Q : Où trouver les logs d'erreur ?**
A : Dans `logs/` et la console des services.

**Q : Comment réinitialiser la base de données ?**
A : `cd backend && alembic downgrade base && alembic upgrade head`
