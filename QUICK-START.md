# ⚡ Commandes Rapides - AOO Gouvernance

## 🚀 Démarrage

### Windows
```batch
start-aoo.bat
```

### Linux/Mac
```bash
./start-aoo.sh
```

### Manuel
```bash
# Terminal 1 - Backend
cd backend && uvicorn app.main:app --reload --port 8000

# Terminal 2 - Frontend
cd "aoo-gouvernance (1)" && npm run dev
```

## 🔗 URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- API Docs: http://localhost:8000/docs
- Health: http://localhost:8000/api/v1/health

## 📦 Installation

```bash
# Backend
cd backend
pip install -r requirements.txt

# Frontend
cd "aoo-gouvernance (1)"
npm install
```

## 🔧 Configuration

### Backend (.env)
```env
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/ao_system
SECRET_KEY=change-me-in-production
CORS_ORIGINS=["http://localhost:5173"]
```

### Frontend (.env.local)
```env
VITE_API_URL=http://localhost:8000/api/v1
```

## 🧪 Tests Rapides

```bash
# Test backend
curl http://localhost:8000/api/v1/health

# Test liste AOs
curl http://localhost:8000/api/v1/appels-offres

# Test avec authentification
curl -H "Authorization: Bearer YOUR_TOKEN" \
     http://localhost:8000/api/v1/appels-offres
```

## 🔐 Sécurité

### Activer l'authentification
```typescript
// Frontend
import { authService } from './services/api';
await authService.login(email, password);
```

### Vérifier les logs
```bash
# Backend
tail -f backend/logs/app.log

# Frontend
# Console navigateur (F12)
```

## 🛠️ Utilitaires

### Arrêter les services
```bash
# Windows
taskkill /F /IM node.exe
taskkill /F /IM python.exe

# Linux/Mac
pkill -f uvicorn
pkill -f vite
```

### Reset la base de données
```bash
cd backend
alembic downgrade base
alembic upgrade head
```

### Build production
```bash
# Frontend
cd "aoo-gouvernance (1)"
npm run build

# Backend
cd backend
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## 📊 Monitoring

### Voir les logs en temps réel
```bash
# Backend
tail -f backend/logs/app.log

# Base de données
psql -U postgres -d ao_system -c "SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 10;"
```

### Statistiques
```bash
# Nombre d'AOs
curl http://localhost:8000/api/v1/appels-offres | jq '. | length'

# Status backend
curl http://localhost:8000/api/v1/health
```

## 🐛 Debug

### Mode mock (sans backend)
```typescript
// config.ts
USE_MOCK_DATA: true
```

### Logs verbose
```bash
# Backend avec logs détaillés
LOG_LEVEL=DEBUG uvicorn app.main:app --reload --port 8000
```

### Nettoyer le cache
```bash
# Frontend
cd "aoo-gouvernance (1)"
rm -rf node_modules/.vite

# Backend
cd backend
rm -rf __pycache__
find . -type d -name __pycache__ -exec rm -rf {} +
```

## 📚 Documentation

- API Swagger: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- README-AOO-GOUVERNANCE.md - Guide complet
- INTEGRATION.md - Intégration
- SECURITY.md - Sécurité
- MIGRATION-AOO.md - Migration

## 🔄 Mise à jour

```bash
# Frontend
cd "aoo-gouvernance (1)"
npm update

# Backend
cd backend
pip install --upgrade -r requirements.txt
```

## ⚠️ Troubleshooting

### Port déjà utilisé
```bash
# Windows
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:8000 | xargs kill -9
```

### CORS error
1. Vérifier `backend/app/config.py` → `cors_origins`
2. Redémarrer le backend

### Cannot connect
1. Backend actif ? → http://localhost:8000/docs
2. Vérifier `.env.local` → `VITE_API_URL`
3. Vérifier console navigateur (F12)
