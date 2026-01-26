# 🚀 Guide de Déploiement - Agent OCR AI

Ce guide présente la **méthode la plus rapide et la plus simple** pour déployer et lancer votre application Agent OCR AI en production ou en développement.

---

## 📋 Table des matières

1. [Vue d'ensemble](#-vue-densemble)
2. [Prérequis](#-prérequis)
3. [Méthode Rapide : Démarrage Local](#-méthode-rapide--démarrage-local-recommandé)
4. [Méthode Production : Docker](#-méthode-production--docker)
5. [Configuration](#-configuration)
6. [Vérification du déploiement](#-vérification-du-déploiement)
7. [Dépannage](#-dépannage)
8. [Maintenance](#-maintenance)

---

## 🎯 Vue d'ensemble

**Agent OCR AI** est composé de 4 services principaux :
- **Backend API** (FastAPI) - Port 8000
- **Frontend** (React + Vite) - Port 3000
- **Agent OCR AI** (Service d'extraction) - Port 9000
- **PostgreSQL** (Base de données) - Port 5432

---

## 📦 Prérequis

### Pour Démarrage Local (Développement)
- **Python 3.11+** : [Télécharger Python](https://www.python.org/downloads/)
- **Node.js 18+** : [Télécharger Node.js](https://nodejs.org/)
- **PostgreSQL 14+** : [Télécharger PostgreSQL](https://www.postgresql.org/download/)
- **Git** : [Télécharger Git](https://git-scm.com/)

### Pour Démarrage Docker (Production)
- **Docker Desktop** : [Télécharger Docker](https://www.docker.com/products/docker-desktop/)
- **Docker Compose** (inclus avec Docker Desktop)

### Comptes API (Obligatoires)
- **OpenRouter API Key** : [Créer un compte](https://openrouter.ai/)
- **Google Gemini API Key** : [Obtenir une clé](https://ai.google.dev/)

---

## ⚡ Méthode Rapide : Démarrage Local (Recommandé)

Cette méthode est **la plus rapide** pour démarrer l'application en moins de 5 minutes.

### Étape 1 : Cloner le projet

```bash
git clone <url-du-repo>
cd agent-ocr-ai
```

### Étape 2 : Configuration de la base de données

#### Option A : Utiliser PostgreSQL local

1. **Démarrer PostgreSQL** sur votre machine
2. **Créer la base de données** :

```bash
# Windows (PowerShell)
psql -U postgres

# Dans psql
CREATE DATABASE ao_system;
CREATE USER ao_user WITH PASSWORD 'ao_password';
GRANT ALL PRIVILEGES ON DATABASE ao_system TO ao_user;
\q
```

3. **Créer le fichier .env** dans le dossier `backend/` :

```bash
cd backend
```

Créez un fichier `.env` avec ce contenu :

```env
# Base de données
DATABASE_URL=postgresql+asyncpg://ao_user:ao_password@localhost:5432/ao_system

# Chemins des données
INPUT_DIR=../agent/data/input
OUTPUT_DIR=../agent/data/output
ARCHIVE_DIR=../agent/data/archive
TEMP_DIR=../agent/data/temp
UPLOAD_DIR=../agent/data/upload

# Watchdog
WATCHDOG_ENABLED=true

# Environnement
ENVIRONMENT=development
LOG_LEVEL=INFO

# JWT Secret (générez-en un unique)
SECRET_KEY=votre-secret-key-tres-securisee-changez-moi

# CORS (pour le frontend local)
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000

# Google OAuth (optionnel pour l'authentification)
GOOGLE_CLIENT_ID=votre-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=votre-client-secret
```

#### Option B : Utiliser Docker pour PostgreSQL uniquement

```bash
docker run -d \
  --name ao_postgres \
  -e POSTGRES_DB=ao_system \
  -e POSTGRES_USER=ao_user \
  -e POSTGRES_PASSWORD=ao_password \
  -p 5432:5432 \
  postgres:16-alpine
```

### Étape 3 : Configuration des clés API

Créez un fichier `.env` à la **racine du projet** avec vos clés API :

```env
# Clé API Gemini
GEMINI_API_KEY=votre-cle-gemini

# OpenRouter
OPENROUTER_API_KEY=votre-cle-openrouter
OPENROUTER_SITE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODELS=google/gemini-2.0-flash-exp:free,tngtech/deepseek-r1t2-chimera:free,meta-llama/llama-3.3-70b-instruct:free

# Configuration OCR et IA
OCR_ENGINE=easyocr
EASYOCR_GPU=false
ANALYSIS_ENGINE=openrouter
```

### Étape 4 : Installation des dépendances Backend

```bash
cd backend

# Créer un environnement virtuel
python -m venv venv

# Activer l'environnement (Windows)
.\venv\Scripts\activate

# Activer l'environnement (Linux/Mac)
# source venv/bin/activate

# Installer les dépendances
pip install -r requirements.txt

# Créer les tables de la base de données
alembic upgrade head
```

### Étape 5 : Installation du Frontend

```bash
cd ../aoo-gouvernance\ (1)

# Installer les dépendances
npm install
```

### Étape 6 : Démarrage rapide avec le script

**Windows** :
```bash
cd ..
.\start-aoo.bat
```

**Linux/Mac** :
```bash
cd ..
chmod +x start-aoo.sh
./start-aoo.sh
```

Le script démarre automatiquement :
- ✅ Backend sur http://localhost:8000
- ✅ Frontend sur http://localhost:5173

### Étape 7 : Accéder à l'application

Ouvrez votre navigateur :
- **Application** : http://localhost:5173
- **API Documentation** : http://localhost:8000/docs
- **API Redoc** : http://localhost:8000/redoc

---

## 🐳 Méthode Production : Docker

Cette méthode est idéale pour le déploiement en production avec tous les services containerisés.

### Étape 1 : Préparer la configuration

1. **Vérifier que Docker Desktop est installé et démarré**

```bash
docker --version
docker-compose --version
```

2. **Créer le fichier .env** à la racine du projet (même configuration que ci-dessus)

### Étape 2 : Construire et démarrer tous les services

```bash
# À la racine du projet
docker-compose up -d --build
```

Cette commande :
- ✅ Construit les images Docker pour backend, frontend et agent OCR
- ✅ Démarre PostgreSQL
- ✅ Crée les réseaux et volumes nécessaires
- ✅ Lance tous les services en arrière-plan

### Étape 3 : Initialiser la base de données

```bash
# Exécuter les migrations
docker-compose exec backend alembic upgrade head
```

### Étape 4 : Vérifier que tous les services sont actifs

```bash
docker-compose ps
```

Vous devriez voir :
```
NAME                STATUS              PORTS
ao_backend          Up X minutes        0.0.0.0:8000->8000/tcp
ao_frontend         Up X minutes        0.0.0.0:5173->5173/tcp
ao_postgres         Up X minutes        0.0.0.0:5432->5432/tcp
ao_agent_ocr_ai     Up X minutes        0.0.0.0:9000->9000/tcp
```

### Étape 5 : Accéder à l'application

- **Application** : http://localhost:5173
- **API** : http://localhost:8000/docs

---

## ⚙️ Configuration

### Configuration Backend (backend/.env)

```env
# Base de données
DATABASE_URL=postgresql+asyncpg://ao_user:ao_password@localhost:5432/ao_system

# Répertoires de données
INPUT_DIR=../agent/data/input
OUTPUT_DIR=../agent/data/output
ARCHIVE_DIR=../agent/data/archive
TEMP_DIR=../agent/data/temp
UPLOAD_DIR=../agent/data/upload

# Watchdog pour surveillance des fichiers
WATCHDOG_ENABLED=true

# Environnement
ENVIRONMENT=production  # ou development
LOG_LEVEL=INFO  # DEBUG, INFO, WARNING, ERROR

# Sécurité JWT
SECRET_KEY=changez-moi-par-une-cle-securisee-de-32-caracteres
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7

# CORS - Origines autorisées
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000,https://votre-domaine.com

# Google OAuth (authentification)
GOOGLE_CLIENT_ID=votre-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=votre-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback

# Email (optionnel)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=votre-email@gmail.com
SMTP_PASSWORD=votre-mot-de-passe-application
EMAIL_FROM=noreply@votre-domaine.com
```

### Configuration Agent OCR (.env à la racine)

```env
# API Keys
GEMINI_API_KEY=votre-cle-api-gemini
OPENROUTER_API_KEY=votre-cle-api-openrouter

# Configuration OpenRouter
OPENROUTER_SITE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODELS=google/gemini-2.0-flash-exp:free,tngtech/deepseek-r1t2-chimera:free

# Moteur OCR
OCR_ENGINE=easyocr  # paddle ou easyocr
EASYOCR_GPU=false   # true si vous avez un GPU CUDA

# Moteur d'analyse IA
ANALYSIS_ENGINE=openrouter  # openrouter ou gemini
```

### Configuration Frontend

Le frontend se configure automatiquement via le fichier `config.ts` :

```typescript
// aoo-gouvernance (1)/config.ts
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
```

Pour la production, créez un fichier `.env` dans `aoo-gouvernance (1)/` :

```env
VITE_API_URL=https://votre-api.com
```

---

## ✅ Vérification du déploiement

### 1. Vérifier le Backend

```bash
curl http://localhost:8000/health
```

Réponse attendue :
```json
{
  "status": "healthy",
  "database": "connected"
}
```

### 2. Vérifier l'API Documentation

Ouvrez : http://localhost:8000/docs

Vous devriez voir l'interface Swagger avec toutes les routes API.

### 3. Vérifier le Frontend

Ouvrez : http://localhost:5173

Vous devriez voir la page de connexion ou le dashboard.

### 4. Vérifier les logs

**Mode Local** :
```bash
# Backend
cd backend
tail -f logs/app.log

# Frontend (dans le terminal npm)
```

**Mode Docker** :
```bash
# Tous les services
docker-compose logs -f

# Service spécifique
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f agent_ocr_ai
```

### 5. Tester l'upload d'un document

1. Connectez-vous à l'application
2. Cliquez sur "Uploader un AO"
3. Glissez-déposez un PDF d'appel d'offres
4. Vérifiez que le traitement démarre

---

## 🔧 Dépannage

### Problème : Le backend ne démarre pas

**Erreur : "Can't connect to database"**

```bash
# Vérifier que PostgreSQL est démarré
# Windows
Get-Service postgresql*

# Vérifier la connexion
psql -U ao_user -d ao_system -h localhost
```

**Solution** :
1. Vérifiez que PostgreSQL est démarré
2. Vérifiez les credentials dans `.env`
3. Vérifiez que la base de données `ao_system` existe

### Problème : Le frontend affiche "Failed to fetch"

**Cause** : Le frontend ne peut pas communiquer avec le backend

**Solution** :
1. Vérifiez que le backend est démarré sur http://localhost:8000
2. Vérifiez la configuration CORS dans `backend/.env`
3. Vérifiez l'URL de l'API dans `aoo-gouvernance (1)/config.ts`

### Problème : Erreur d'authentification Google OAuth

**Solution** :
1. Vérifiez vos credentials Google OAuth dans le `.env`
2. Vérifiez que l'URL de redirection est bien configurée dans Google Console
3. URL de redirection : `http://localhost:8000/api/v1/auth/google/callback`

### Problème : Docker - Port déjà utilisé

**Erreur : "Bind for 0.0.0.0:8000 failed: port is already allocated"**

**Solution** :
```bash
# Windows - Trouver le processus utilisant le port
netstat -ano | findstr :8000

# Tuer le processus (remplacez PID par l'ID du processus)
taskkill /PID <PID> /F

# Ou changer le port dans docker-compose.yml
# Modifier "8000:8000" en "8001:8000"
```

### Problème : OCR ne fonctionne pas

**Solution** :
1. Vérifiez que les dépendances OCR sont installées :
```bash
pip install paddleocr easyocr
```

2. Vérifiez les clés API dans le `.env` à la racine
3. Vérifiez les logs pour voir les erreurs détaillées

### Problème : Migration de base de données échoue

```bash
# Réinitialiser les migrations
cd backend
alembic downgrade base
alembic upgrade head

# Si ça ne fonctionne pas, recréer la base
# Attention : cela supprime toutes les données
dropdb ao_system  # ou via psql: DROP DATABASE ao_system;
createdb ao_system  # ou via psql: CREATE DATABASE ao_system;
alembic upgrade head
```

---

## 🔄 Maintenance

### Arrêter l'application

**Mode Local** :
- Fermez les fenêtres de terminal (Ctrl+C)

**Mode Docker** :
```bash
docker-compose down
```

### Redémarrer l'application

**Mode Docker** :
```bash
docker-compose restart
```

### Voir les logs

**Mode Docker** :
```bash
# En temps réel
docker-compose logs -f

# 100 dernières lignes
docker-compose logs --tail=100

# Service spécifique
docker-compose logs -f backend
```

### Sauvegarder la base de données

```bash
# Créer un backup
docker-compose exec postgres pg_dump -U ao_user ao_system > backup_$(date +%Y%m%d).sql

# Restaurer un backup
docker-compose exec -T postgres psql -U ao_user ao_system < backup_20260122.sql
```

### Mettre à jour l'application

```bash
# Récupérer les dernières modifications
git pull

# Reconstruire les images
docker-compose up -d --build

# Appliquer les migrations
docker-compose exec backend alembic upgrade head
```

### Nettoyer les données temporaires

```bash
# Nettoyer les fichiers temporaires
rm -rf agent/data/temp/*
rm -rf agent/data/upload/*

# Garder les archives et outputs importants
```

### Surveiller les performances

```bash
# Utilisation CPU/Mémoire
docker stats

# Espace disque
docker system df

# Nettoyer les images inutilisées
docker system prune -a
```

---

## 🌍 Déploiement sur un serveur distant

### 1. Préparer le serveur

**Prérequis serveur** :
- Ubuntu 22.04+ / Debian 11+ / CentOS 8+
- 4 GB RAM minimum
- 20 GB espace disque
- Docker et Docker Compose installés

```bash
# Installer Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Installer Docker Compose
sudo apt-get update
sudo apt-get install docker-compose-plugin
```

### 2. Transférer le projet

```bash
# Sur votre machine locale
rsync -avz --exclude 'node_modules' --exclude 'venv' --exclude '.git' \
  . user@votre-serveur:/opt/agent-ocr-ai/
```

### 3. Configurer les variables d'environnement

```bash
# Sur le serveur
cd /opt/agent-ocr-ai
nano .env
# Ajoutez vos configurations
```

### 4. Démarrer l'application

```bash
# Sur le serveur
docker-compose up -d --build

# Initialiser la base de données
docker-compose exec backend alembic upgrade head
```

### 5. Configurer un reverse proxy (Nginx)

```nginx
# /etc/nginx/sites-available/agent-ocr-ai
server {
    listen 80;
    server_name votre-domaine.com;

    location / {
        proxy_pass http://localhost:5173;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# Activer le site
sudo ln -s /etc/nginx/sites-available/agent-ocr-ai /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 6. Configurer HTTPS avec Let's Encrypt

```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d votre-domaine.com
```

---

## 📊 Monitoring en production

### Logs centralisés

```bash
# Configurer la rotation des logs
cat > /etc/logrotate.d/agent-ocr-ai <<EOF
/opt/agent-ocr-ai/backend/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data www-data
}
EOF
```

### Surveillance des services

```bash
# Créer un script de monitoring
cat > /opt/agent-ocr-ai/monitor.sh <<'EOF'
#!/bin/bash
services=("backend" "frontend" "postgres" "agent_ocr_ai")
for service in "${services[@]}"; do
    if ! docker-compose ps | grep $service | grep Up > /dev/null; then
        echo "Service $service is down! Restarting..."
        docker-compose restart $service
    fi
done
EOF

chmod +x /opt/agent-ocr-ai/monitor.sh

# Ajouter au crontab (toutes les 5 minutes)
crontab -e
# Ajouter : */5 * * * * /opt/agent-ocr-ai/monitor.sh
```

---

## 🚀 Résumé des commandes essentielles

### Démarrage rapide local
```bash
# 1. Installation
cd backend && pip install -r requirements.txt && cd ..
cd "aoo-gouvernance (1)" && npm install && cd ..

# 2. Configuration
# Créer les fichiers .env (voir sections ci-dessus)

# 3. Démarrage
.\start-aoo.bat  # Windows
```

### Démarrage Docker
```bash
# 1. Configuration
# Créer le fichier .env à la racine

# 2. Démarrage
docker-compose up -d --build
docker-compose exec backend alembic upgrade head

# 3. Vérification
docker-compose ps
docker-compose logs -f
```

---

## 📞 Support

En cas de problème :

1. **Vérifier les logs** :
   - Mode local : `backend/logs/app.log`
   - Mode Docker : `docker-compose logs -f`

2. **Vérifier la configuration** :
   - Fichiers `.env` correctement configurés
   - Clés API valides
   - Base de données accessible

3. **Consulter la documentation** :
   - `README.md` - Documentation générale
   - `backend/QUICKSTART.md` - Guide backend
   - `DOCUMENTATION.md` - Documentation complète

---

## 🎉 Félicitations !

Votre application Agent OCR AI est maintenant déployée et prête à être utilisée !

**Prochaines étapes** :
1. Créer votre premier utilisateur admin
2. Configurer les permissions
3. Uploader votre premier appel d'offres
4. Explorer l'API Documentation sur http://localhost:8000/docs

**Bon déploiement ! 🚀**
