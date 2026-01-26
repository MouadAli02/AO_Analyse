# Préparation Globale au Déploiement – AOO Gouvernance (Frontend, Backend, Agent)

Ce guide synthétise toutes les étapes pour préparer et déployer l’ensemble de la plateforme : frontend (AOO Gouvernance), backend (API FastAPI), et agent (orchestrateur/processus).

---

## 1. Pré-requis généraux
- Docker et Docker Compose installés
- Accès aux sources de chaque composant (frontend, backend, agent)
- Variables d’environnement et secrets prêts (ne jamais commit en clair)
- Accès à une base PostgreSQL (locale ou cloud)

---

## 2. Backend (FastAPI)
- Vérifier/adapter le fichier `backend/Dockerfile`
- Vérifier/adapter `backend/docker-compose.yml` (ou global)
- Créer/adapter le fichier `.env` (DB, secrets, CORS, etc.)
- Installer les dépendances :
  ```bash
  cd backend
  pip install -r requirements.txt
  ```
- Lancer en local pour test :
  ```bash
  uvicorn app.main:app --reload --port 8000
  ```
- Pour Docker :
  ```bash
  docker-compose up --build backend
  ```
- Migrer la base :
  ```bash
  docker-compose exec backend alembic upgrade head
  ```

---

## 3. Frontend (AOO Gouvernance)
- Vérifier/adapter le fichier `aoo-gouvernance (1)/Dockerfile`
- Vérifier/adapter `aoo-gouvernance (1)/docker-compose.yml` (ou global)
- Créer/adapter `.env` (URL backend, clés API, etc.)
- Installer les dépendances :
  ```bash
  cd "aoo-gouvernance (1)"
  npm install
  ```
- Lancer en local pour test :
  ```bash
  npm run dev
  ```
- Pour Docker :
  ```bash
  docker-compose up --build frontend
  ```

---

## 4. Agent (Orchestrateur)
  - Vérifier/adapter le fichier `agent/src/Dockerfile` ou `agent ocr_ai/Dockerfile`
  - Vérifier/adapter `agent/src/docker-compose.yml` ou global
- Créer/adapter `.env` (URL backend, endpoints, secrets, etc.)
- Installer les dépendances :
  ```bash
  cd agent/src
  pip install -r requirements.txt
  ```
- Lancer en local pour test :
  ```bash
  python -m agent.src.orchestrator.ao_agent
  ```
- Pour Docker :
  ```bash
  docker-compose up --build agent
  ```

---

## 5. Orchestration globale (docker-compose)
- Centraliser tous les services dans un `docker-compose.yml` à la racine si possible :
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
    frontend:
      build: ./aoo-gouvernance (1)
      env_file:
        - ./aoo-gouvernance (1)/.env
      ports:
        - "5173:5173"
      depends_on:
        - backend
    agent:
      build: ./agent/src
      env_file:
        - ./agent/src/.env
      depends_on:
        - backend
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
- Adapter les chemins, ports et variables selon votre infra

---

## 6. Conseils production
- Utiliser HTTPS (proxy nginx/traefik devant frontend et backend)
- Sécuriser les variables d’environnement et secrets
- Sauvegarder les volumes (DB, fichiers uploadés)
- Mettre à jour régulièrement les images et dépendances
- Surveiller les logs et la santé des services

---

*Ce guide permet de préparer et déployer toute la plateforme AOO Gouvernance de façon cohérente, sécurisée et maintenable.*
