# Préparation du Backend OCR-AI pour le Déploiement Docker

Ce guide explique comment passer d’un fonctionnement local à une préparation optimale pour le déploiement via Docker.

---

## 1. Fonctionnement local

- **Installation des dépendances** :
  ```bash
  cd backend
  python -m pip install --upgrade pip
  pip install -r requirements.txt
  ```
- **Configuration locale** :
  - Créer un fichier `.env` avec les variables nécessaires (DB, secrets, etc.)
  - Vérifier la connexion à la base PostgreSQL locale
- **Lancement de l’app** :
  ```bash
  uvicorn app.main:app --reload --port 8000
  ```
- **Tests** :
  - Vérifier les endpoints sur http://localhost:8000/docs
  - Utiliser la base de données locale

---

## 2. Préparation pour Docker

### a. Organisation des fichiers
- Vérifier la présence des fichiers suivants :
  - `Dockerfile` (instructions build backend)
  - `docker-compose.yml` (orchestration multi-services)
  - `.env` (variables d’environnement, ne pas commit en clair)
  - `requirements.txt` (dépendances Python)
  - `alembic.ini` et migrations (pour la DB)

### b. Adapter la configuration
- **Variables d’environnement** :
  - Utiliser des variables pour la DB, les secrets, le port, etc.
  - Exemple dans Dockerfile :
    ```dockerfile
    ENV DATABASE_URL=postgresql://user:pass@db:5432/ocr
    ENV SECRET_KEY=xxxx
    ```
- **CORS** :
  - Autoriser uniquement les origines nécessaires en production
- **Logs** :
  - Rediriger les logs vers un dossier monté ou stdout/stderr

### c. Dockerfile (exemple simplifié)
```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### d. docker-compose.yml (exemple simplifié)
```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    env_file:
      - ./backend/.env
    ports:
      - "8000:8000"
    depends_on:
      - db
  db:
    image: postgres:14
    environment:
      POSTGRES_USER: ocr
      POSTGRES_PASSWORD: ocrpass
      POSTGRES_DB: ocr
    volumes:
      - db_data:/var/lib/postgresql/data
volumes:
  db_data:
```

### e. Migration et initialisation
- **Migrer la base** :
  ```bash
  docker-compose exec backend alembic upgrade head
  ```
- **Vérifier les logs et la santé** :
  - Accéder à http://localhost:8000/health
  - Vérifier les logs dans le conteneur

---

## 3. Conseils pour la production
- **Utiliser HTTPS** (proxy nginx ou traefik devant le backend)
- **Limiter les accès SSH/FTP**
- **Sauvegarder et sécuriser les volumes** (DB, fichiers uploadés)
- **Mettre à jour les images régulièrement**
- **Surveiller les logs et la consommation**

---

*Ce guide permet de passer d’un développement local à une préparation Docker robuste et sécurisée pour le déploiement.*
