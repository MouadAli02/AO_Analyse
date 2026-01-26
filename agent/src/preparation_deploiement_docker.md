# Préparation du dossier src/ pour le Déploiement Docker

Ce guide explique comment préparer le dossier src/ (agent/orchestrateur/services Python) pour un déploiement propre et sécurisé avec Docker.

---

## 1. Fonctionnement local

- **Installation des dépendances** :
  ```bash
  cd agent/src
  python -m pip install --upgrade pip
  pip install -r requirements.txt
  ```
- **Configuration locale** :
  - Créer un fichier `.env` avec les variables nécessaires (DB, secrets, endpoints, etc.)
  - Vérifier la connexion aux services externes (backend, OCR, etc.)
- **Lancement de l’agent** :
  ```bash
  python -m agent.src.orchestrator.ao_agent  # ou le point d’entrée de l’agent
  ```
- **Tests** :
  - Vérifier les logs et la communication avec le backend

---

## 2. Préparation pour Docker

### a. Organisation des fichiers
- Vérifier la présence des fichiers suivants :
  - `Dockerfile` (instructions build agent)
  - `docker-compose.yml` (orchestration multi-services si besoin)
  - `.env` (variables d’environnement, ne pas commit en clair)
  - `requirements.txt` (dépendances Python)

### b. Adapter la configuration
- **Variables d’environnement** :
  - Utiliser des variables pour la DB, les secrets, les endpoints, etc.
  - Exemple dans Dockerfile :
    ```dockerfile
    ENV BACKEND_URL=http://backend:8000
    ENV SECRET_KEY=xxxx
    ```
- **Logs** :
  - Rediriger les logs vers un dossier monté ou stdout/stderr

### c. Dockerfile (exemple simplifié)
```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "-m", "orchestrator.main"]
```

### d. docker-compose.yml (exemple simplifié)
```yaml
version: '3.8'
services:
  agent:
    build: ./agent/src
    env_file:
      - ./agent/src/.env
    depends_on:
      - backend
    volumes:
      - ./data:/app/data  # si besoin de persistance locale
```

### e. Initialisation
- **Vérifier la communication** avec le backend et les autres services
- **Vérifier les logs** dans le conteneur

---

## 3. Conseils pour la production
- **Utiliser HTTPS** pour les communications sensibles
- **Limiter les accès SSH/FTP**
- **Sauvegarder et sécuriser les volumes** (logs, data, etc.)
- **Mettre à jour les images régulièrement**
- **Surveiller les logs et la consommation**

---

*Ce guide permet de passer d’un développement local à une préparation Docker robuste et sécurisée pour l’agent du dossier src/.*
