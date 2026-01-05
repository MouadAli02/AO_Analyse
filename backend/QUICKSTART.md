# Guide de démarrage Backend

## Prérequis

- Python 3.11+
- PostgreSQL 16
- Accès au dossier `data/` partagé avec le watcher OCR-IA

## Installation

### 1. Environnement virtuel

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### 2. Dépendances

```powershell
pip install -r requirements.txt
```

### 3. Configuration

```powershell
# Copier le fichier d'exemple
cp .env.example .env

# Éditer .env avec vos paramètres
notepad .env
```

**Variables critiques:**
- `DATABASE_URL`: Connexion PostgreSQL
- `INPUT_DIR`: Dossier surveillé par le watcher (../data/input)
- `OUTPUT_DIR`: Dossier de sortie du watcher (../data/output)
- `WATCHDOG_ENABLED`: true (activer détection temps réel)

### 4. Base de données

```powershell
# Créer la base
createdb ao_system

# Générer migration initiale
alembic revision --autogenerate -m "Initial schema"

# Appliquer migrations
alembic upgrade head
```

## Démarrage

### Mode développement

```powershell
# Avec reload auto
uvicorn app.main:app --reload --port 8000
```

### Mode production

```powershell
# Avec Gunicorn (Linux/Mac)
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000

# Avec Uvicorn (Windows)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## Vérification

```powershell
# Health check
curl http://localhost:8000/health

# Vérifier DB
curl http://localhost:8000/health/db

# Vérifier filesystem
curl http://localhost:8000/health/filesystem

# Vérifier Watchdog
curl http://localhost:8000/health/watchdog
```

## Utilisation

### 1. Upload d'un AO

```powershell
curl -X POST http://localhost:8000/api/v1/ao \
  -F "files=@RC.pdf" \
  -F "files=@CPS.pdf" \
  -F "files=@Avis.pdf"
```

Réponse:
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "status": "uploaded",
  "input_path": "data/input/ao_123e4567-e89b-12d3-a456-426614174000",
  "total_documents": 3,
  "created_at": "2026-01-02T10:00:00Z"
}
```

### 2. Traitement automatique

Le watcher OCR-IA détecte automatiquement le dossier `input/ao_<ID>/` et:
1. Extrait le texte (OCR)
2. Analyse avec IA (LLM)
3. Génère `output/ao_<ID>.json`

Le backend Watchdog détecte le JSON et:
1. Parse et valide
2. Sauvegarde en DB
3. Met à jour le statut: `processing` → `completed`

### 3. Vérifier le statut

```powershell
curl http://localhost:8000/api/v1/ao/{ao_id}/status
```

### 4. Récupérer les données

```powershell
# JSON OCR brut
curl http://localhost:8000/api/v1/ao/{ao_id}/extraction

# Données métier structurées
curl http://localhost:8000/api/v1/ao/{ao_id}/metier
```

## Architecture du flux

```
1. CLIENT → POST /api/v1/ao (upload PDFs)
   ↓
2. BACKEND → Crée input/ao_<ID>/ + Copie fichiers
   ↓
3. WATCHER (autonome) → Détecte input/, traite, génère output/ao_<ID>.json
   ↓
4. BACKEND WATCHDOG → Détecte output/*.json
   ↓
5. BACKEND PARSER → Valide JSON, sauvegarde DB
   ↓
6. CLIENT → GET /api/v1/ao/{id}/metier (récupère données)
```

## Logs

```powershell
# Tail des logs
tail -f logs/app.log

# Niveau DEBUG (dev)
# Éditer .env: LOG_LEVEL=DEBUG
```

## Tests

```powershell
# Tests unitaires
pytest tests/

# Coverage
pytest --cov=app --cov-report=html
```

## Troubleshooting

### Le Watchdog ne détecte pas les fichiers

- Vérifier `WATCHDOG_ENABLED=true` dans `.env`
- Vérifier logs: "Watchdog started"
- Sur Windows: le polling peut être plus fiable que inotify

### Erreur de validation JSON

- Consulter `validation_errors` dans extraction OCR
- Le JSON est sauvegardé même avec erreurs (mode dégradé)
- Vérifier compatibilité schéma Pydantic avec prompt watcher

### Timeout traitement

- Défaut: 10 minutes max
- Augmenter `MAX_PROCESSING_TIME` dans `.env`
- Vérifier que le watcher fonctionne

### Erreur DB

- Vérifier connexion: `DATABASE_URL`
- Réexécuter migrations: `alembic upgrade head`
- Vérifier logs PostgreSQL

## Documentation API

API interactive (Swagger):
```
http://localhost:8000/docs
```

ReDoc:
```
http://localhost:8000/redoc
```

## Production

### Docker Compose

```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql+asyncpg://...
      - INPUT_DIR=/data/input
      - OUTPUT_DIR=/data/output
    volumes:
      - ../data:/data
    depends_on:
      - postgres
  
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: ao_system
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    
volumes:
  postgres_data:
```

### Monitoring

- Metrics Prometheus: `http://localhost:9090` (si activé)
- Logs structurés JSON pour ELK/Loki
- Health checks exposés pour orchestrateurs

## Support

Logs à consulter en cas de problème:
1. `logs/app.log` - Logs application
2. Logs PostgreSQL
3. Logs watcher OCR-IA (séparé)
