# 🚀 Démarrage Rapide - AOO Gouvernance avec Backend

## Prérequis

- **Python 3.11+** installé
- **Node.js 18+** et npm installés
- **PostgreSQL** en cours d'exécution
- Base de données `ao_system` créée

## Installation Complète

### 1. Installation Backend

```bash
cd backend
pip install -r requirements.txt
```

### 2. Installation Frontend

```bash
cd "aoo-gouvernance (1)"
npm install
```

### 3. Configuration

#### Backend (.env)
Créez un fichier `.env` dans le dossier `backend/` :

```env
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/ao_system
SECRET_KEY=votre-cle-secrete-changez-moi-en-production
CORS_ORIGINS=["http://localhost:5173","http://localhost:5174"]
WATCHDOG_ENABLED=true
```

#### Frontend (.env.local)
Le fichier existe déjà dans `aoo-gouvernance (1)/.env.local` :

```env
VITE_API_URL=http://localhost:8000/api/v1
```

## Démarrage

### Option 1 : Script Automatique (Windows)

Double-cliquez sur `start-aoo.bat` à la racine du projet.

### Option 2 : Script Automatique (Linux/Mac)

```bash
chmod +x start-aoo.sh
./start-aoo.sh
```

### Option 3 : Manuel

#### Terminal 1 - Backend
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

#### Terminal 2 - Frontend
```bash
cd "aoo-gouvernance (1)"
npm run dev
```

## Accès aux Services

| Service | URL | Description |
|---------|-----|-------------|
| **Frontend** | http://localhost:5173 | Interface utilisateur AOO |
| **Backend API** | http://localhost:8000 | API REST FastAPI |
| **API Docs** | http://localhost:8000/docs | Documentation Swagger interactive |
| **ReDoc** | http://localhost:8000/redoc | Documentation ReDoc |
| **Health** | http://localhost:8000/api/v1/health | Status du backend |

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Vite + React)               │
│                  aoo-gouvernance (1)/                    │
│                  Port: 5173                              │
└────────────────────────┬────────────────────────────────┘
                         │
                         │ HTTP/REST (CORS activé)
                         │
┌────────────────────────▼────────────────────────────────┐
│                   Backend (FastAPI)                      │
│                   backend/                               │
│                   Port: 8000                             │
│  ┌───────────────────────────────────────────────────┐  │
│  │ • Authentification JWT                            │  │
│  │ • Rate Limiting                                   │  │
│  │ • Validation Pydantic                            │  │
│  │ • Headers de sécurité                            │  │
│  └───────────────────────────────────────────────────┘  │
└────────────────────────┬────────────────────────────────┘
                         │
                         │ SQLAlchemy (async)
                         │
┌────────────────────────▼────────────────────────────────┐
│              Base de Données PostgreSQL                  │
│                   ao_system                              │
└──────────────────────────────────────────────────────────┘
```

## Fonctionnalités de Sécurité

✅ **Backend** :
- CORS configuré pour origines spécifiques
- Rate limiting contre les abus
- Headers de sécurité HTTP
- Validation stricte des données (Pydantic)
- JWT pour l'authentification (si activée)
- Logs d'audit pour toutes les actions

✅ **Frontend** :
- Gestion automatique des tokens JWT
- Timeout de session
- Gestion des erreurs réseau
- Retry automatique en cas d'échec

## Mode Mock vs Backend Réel

Le frontend peut fonctionner en deux modes :

### Mode Backend Réel (par défaut)
```typescript
// config.ts
USE_MOCK_DATA: false
```

### Mode Mock (pour développement sans backend)
```typescript
// config.ts
USE_MOCK_DATA: true
```

## Développement

### Hot Reload
Les deux serveurs supportent le hot reload :
- **Backend** : Modification auto-détectée par uvicorn
- **Frontend** : HMR (Hot Module Replacement) par Vite

### Logs
- **Backend** : `logs/app.log` et console
- **Frontend** : Console navigateur (F12)

## Endpoints API Principaux

### Appels d'Offres
```http
GET    /api/v1/appels-offres              # Liste tous les AOs
GET    /api/v1/appels-offres/{id}         # Détails d'un AO par ID
GET    /api/v1/appels-offres/numero/{num} # Détails d'un AO par numéro
PUT    /api/v1/appels-offres/{id}         # Mettre à jour un AO
PATCH  /api/v1/appels-offres/{id}/status  # Changer le statut
```

### Documents
```http
POST   /api/v1/documents/{aoId}/upload    # Upload un document
GET    /api/v1/documents/{aoId}/uploaded  # Liste des documents
```

### Authentification (optionnelle)
```http
POST   /api/v1/auth/login                 # Connexion
POST   /api/v1/auth/logout                # Déconnexion
GET    /api/v1/auth/me                    # Utilisateur actuel
```

## Troubleshooting

### ❌ Erreur CORS
**Problème** : `CORS policy: No 'Access-Control-Allow-Origin'`

**Solution** :
1. Vérifiez que le backend tourne sur le port 8000
2. Vérifiez `CORS_ORIGINS` dans `backend/.env`
3. Redémarrez le backend

### ❌ Cannot connect to backend
**Problème** : Le frontend ne peut pas se connecter

**Solution** :
1. Testez : http://localhost:8000/api/v1/health
2. Vérifiez `VITE_API_URL` dans `aoo-gouvernance (1)/.env.local`
3. Vérifiez les logs du backend

### ❌ Database connection error
**Problème** : Erreur de connexion à PostgreSQL

**Solution** :
1. Vérifiez que PostgreSQL est démarré
2. Vérifiez `DATABASE_URL` dans `backend/.env`
3. Vérifiez que la base `ao_system` existe

### ❌ Port already in use
**Problème** : `Address already in use`

**Solution** :
```bash
# Windows
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:8000 | xargs kill -9
```

## Production

Pour déployer en production, consultez :
- `aoo-gouvernance (1)/SECURITY.md` - Checklist sécurité
- `backend/DEPLOYMENT.md` - Guide de déploiement

## Support

Pour toute question ou problème :
1. Vérifiez les logs
2. Consultez la documentation API : http://localhost:8000/docs
3. Consultez `INTEGRATION.md` et `SECURITY.md`
