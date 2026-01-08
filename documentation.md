# Documentation technique Agent OCR AI

## Architecture
### Backend

- FastAPI
- PostgreSQL
- Alembic
- Authentification OAuth2/JWT (Google)
- Logging avancé
- Watchdog fichiers
### Frontend

- React + TypeScript
- Tailwind CSS
- Kanban interactif (drag & drop, statut, badge AO)
## Quickstart

1. Installer les dépendances backend : `pip install -r backend/requirements.txt`
2. Installer les dépendances frontend : `npm install` dans le dossier frontend
3. Configurer le fichier `.env` (voir `.env.example`)
4. Lancer le backend : `uvicorn backend.app.main:app --reload`
5. Lancer le frontend : `npm run dev` dans le dossier frontend
## Configuration .env

Exemple de variables :

SECRET_KEY=...
DATABASE_URL=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=...
VITE_API_URL=...
OPENROUTER_API_KEY=...
GEMINI_API_KEY=...
OCR_ENGINE=...
WATCHDOG_ENABLED=...
FILE_STABILITY_DELAY=...
MAX_FILE_SIZE=...
ALLOWED_EXTENSIONS=...
ALLOWED_MIME_TYPES=...
ENABLE_METRICS=...
METRICS_PORT=...
## Fonctionnalités avancées

- Drag & drop Kanban
- Statut AO
- Badge AO
- Logging avancé
- Watchdog fichiers
- Authentification Google OAuth2
## Déploiement

Utilisez Docker et docker-compose pour déployer l'application en production.

## Contact

Contactez l'équipe pour toute question technique.

# Documentation Agent OCR AI

## Présentation
Agent OCR AI est une solution Python modulaire pour l'automatisation de l'analyse documentaire, combinant OCR (PaddleOCR/EasyOCR), analyse IA (LLM via OpenRouter ou Gemini), et surveillance temps réel du filesystem.


## Diagramme d'architecture technique


```mermaid
flowchart LR
    FE["Frontend\nReact/TS"] --> API["FastAPI API\nBackend"]
    API --> DB["PostgreSQL\nDatabase"]
    API --> AGENT["Agent OCR\nPython"]
    AGENT --> OCR["OCR Engine\n(PaddleOCR/EasyOCR)"]
    AGENT --> LLM["Analyse IA\n(LLM)"]
    API --> WATCHDOG["Watchdog Service\n(Backend)"]
    FS["Filesystem\ndata/"]
    FS -->|input/| API
    FS -->|output/| API
    FS -->|ocr/| API
    FS -->|archive/| API
    WATCHDOG --> FS
    DB <-- API
```

## Fonctionnalités principales
- Traitement OCR automatisé (PDF multi-pages, cache, choix du moteur)
- Analyse documentaire IA (extraction structurée via LLM)
- Surveillance temps réel du filesystem (pas de files d'attente)
- Architecture modulaire (ajout facile de moteurs OCR/IA)
- Logs détaillés et gestion d'erreurs
- Post-traitement JSON robuste (auto-fix JSON partiel)

## Structure du projet
```
requirements.txt            # Dépendances Python
src/
    cli/                      # Interface en ligne de commande
    config/                   # Paramètres et configuration
    domain/                   # Modèles et énumérations
    infrastructure/           # Fichiers, logs, clients externes
    orchestrator/             # Orchestration des agents
    services/
        analysis/               # Moteur d’analyse IA et prompts
        ocr/                    # Moteurs OCR (PaddleOCR, EasyOCR) et worker
data/
    input/                    # Documents à traiter
    output/                   # Résultats JSON
    ocr/                      # Résultats OCR (TXT)
    archive/                  # Archives
.ocr_cache/                 # Cache OCR (pour accélérer les traitements)
logs/                       # Logs détaillés
```

## Démarrage rapide

1. Installer les dépendances :
     ```bash
     pip install -r requirements.txt
     ```
2. Lancer l'agent OCR en mode surveillance :
     ```bash
     python -m src.cli.main --mode watch --interval 30
     ```

## Configuration

- `.env` : API keys, modèle LLM, etc.
- `src/config/settings.py` : chemins, options OCR, intervalle, etc.
- `requirements.txt` : dépendances Python (easyocr, paddleocr, etc.)

## Choix du moteur OCR

- Par défaut : PaddleOCR (`src/services/ocr/engine.py`)
- Pour EasyOCR : utiliser `src/services/ocr/engine2_0.py` et modifier l’appel dans `worker.py`.
- Pour ajouter un moteur : créer une classe avec `extract_text(pdf_path)`.

## Analyse IA : OpenRouter et Gemini

- Par défaut : OpenRouter (`src/services/analysis/engine.py`)
- Pour Gemini (Google AI) : utiliser `src/services/analysis/engine2_1.py` et renseigner la clé dans `.env` (`GEMINI_API_KEY`).
- Le prompt doit être adapté au format du moteur choisi.

## Gestion du cache OCR

- Les résultats OCR sont stockés dans `.ocr_cache/`.
- Pour forcer un nouveau traitement, supprimez ce dossier :
    ```powershell
    Remove-Item -Recurse -Force .ocr_cache
    ```

## Logs & Debug

- Logs détaillés dans `logs/`
- Réponses brutes LLM dans `debug_llm_raw.txt`
- Si l’analyse IA échoue (ex : erreur "nom"), réduisez la taille du texte envoyé (chunking automatique recommandé)

## FAQ

**Q : Peut-on traiter des fichiers Word ?**
A : Non, il faut d’abord convertir en PDF.

**Q : Comment changer l’API key ?**
A : Modifier `.env`.

**Q : Comment ajouter un moteur OCR ?**
A : Créer un fichier dans `src/services/ocr/`, implémenter une classe avec `extract_text(pdf_path)`.

**Q : Où sont les logs ?**
A : Dans `logs/` et `debug_llm_raw.txt`.

**Q : Comment publier un job OCR ?**
A : Placer les PDFs dans `data/input/ao_{uuid}/`. L'agent détecte automatiquement.

**Q : Comment changer le moteur OCR ou IA ?**
A : Modifier l'import et l'instanciation dans `src/orchestrator/ao_agent.py`.