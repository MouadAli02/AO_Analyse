# 🔄 Migration vers le nouveau frontend AOO Gouvernance

## ✅ Modifications Effectuées

### Backend (`backend/`)

#### 1. Configuration CORS mise à jour
**Fichier**: `backend/app/config.py`
- Ajout du support pour le nouveau frontend Vite (ports 5173, 5174)

#### 2. Headers de sécurité HTTP
**Fichier**: `backend/app/main.py`
- Middleware ajouté pour les headers de sécurité
- Protection XSS, Clickjacking, MIME sniffing
- HSTS pour la production

### Frontend (`aoo-gouvernance (1)/`)

#### 1. Configuration API
**Fichier**: `config.ts`
- URL backend: `http://localhost:8000/api/v1`
- Mode mock désactivé par défaut
- Timeout augmenté à 30 secondes

#### 2. Variables d'environnement
**Fichier**: `.env.local`
```env
VITE_API_URL=http://localhost:8000/api/v1
```

#### 3. Service API adapté
**Fichier**: `services/api.ts`
- Routes adaptées aux endpoints backend
- Gestion des tokens JWT
- Gestion des erreurs améliorée
- Service d'authentification ajouté

#### 4. Documentation
Nouveaux fichiers créés :
- `INTEGRATION.md` - Guide d'intégration
- `SECURITY.md` - Configuration sécurité
- `README-AOO-GOUVERNANCE.md` - Guide complet

## 🚀 Démarrage Rapide

### Étape 1 : Installer les dépendances (si nécessaire)

```bash
# Frontend
cd "aoo-gouvernance (1)"
npm install
```

### Étape 2 : Démarrer les services

#### Option A : Script automatique (Windows)
```bash
# À la racine du projet
start-aoo.bat
```

#### Option B : Manuel

**Terminal 1 - Backend**
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 - Frontend**
```bash
cd "aoo-gouvernance (1)"
npm run dev
```

### Étape 3 : Accéder à l'application

- Frontend : http://localhost:5173
- Backend API : http://localhost:8000/docs

## 🔐 Sécurité Configurée

### Backend
✅ CORS configuré avec origines spécifiques
✅ Rate limiting activé
✅ Headers de sécurité HTTP
✅ Validation stricte des données
✅ Support JWT pour l'authentification
✅ Logs d'audit

### Frontend
✅ Gestion automatique des tokens
✅ Timeout de requêtes
✅ Gestion des erreurs réseau
✅ Support de l'authentification

## 📊 Comparaison Frontend

| Fonctionnalité | Ancien Frontend | Nouveau Frontend (AOO) |
|---------------|-----------------|------------------------|
| Framework | React + Vite | React + Vite |
| Port | 3000 | 5173 |
| Mock Data | Non | Oui (désactivable) |
| Auth JWT | Oui | Oui |
| TypeScript | Oui | Oui |
| API Client | Custom | Custom avec auth |
| Config | Manuelle | Fichier .env |

## 🔧 Configuration Avancée

### Activer l'authentification

1. **Backend** : L'authentification est déjà configurée dans `backend/app/api/v1/auth.py`

2. **Frontend** : Utiliser `authService` dans `services/api.ts`

```typescript
import { authService } from './services/api';

// Connexion
const { access_token, user } = await authService.login(email, password);

// Vérifier si authentifié
if (authService.isAuthenticated()) {
  // Utilisateur connecté
}

// Déconnexion
await authService.logout();
```

### Personnaliser le timeout

```typescript
// config.ts
export const CONFIG = {
  API_TIMEOUT: 60000, // 60 secondes
  // ...
};
```

### Activer les données mockées (dev sans backend)

```typescript
// config.ts
export const CONFIG = {
  USE_MOCK_DATA: true, // true = mock, false = backend réel
  // ...
};
```

## 🧪 Tests

### Tester la connexion backend

```bash
curl http://localhost:8000/api/v1/health
# Réponse attendue: {"status": "healthy"}
```

### Tester l'API depuis le frontend

Ouvrez la console navigateur (F12) :
```javascript
fetch('http://localhost:8000/api/v1/appels-offres')
  .then(r => r.json())
  .then(console.log);
```

## 📝 Prochaines Étapes

1. **Tester l'intégration** :
   - Vérifier que le frontend charge les données du backend
   - Tester la création/modification d'AO
   - Tester l'upload de documents

2. **Personnaliser** :
   - Ajuster les couleurs/thème si nécessaire
   - Ajouter des composants spécifiques
   - Configurer l'authentification selon vos besoins

3. **Production** :
   - Suivre la checklist dans `SECURITY.md`
   - Configurer un reverse proxy (Nginx)
   - Activer HTTPS
   - Mettre à jour les CORS_ORIGINS

## ❓ Questions Fréquentes

**Q : Puis-je utiliser l'ancien et le nouveau frontend en même temps ?**
R : Oui, ils fonctionnent sur des ports différents (3000 vs 5173).

**Q : Comment revenir à l'ancien frontend ?**
R : Démarrez simplement l'ancien : `cd frontend && npm run dev`

**Q : Les données sont-elles partagées entre les deux frontends ?**
R : Oui, ils utilisent la même base de données via le backend.

**Q : L'authentification fonctionne-t-elle automatiquement ?**
R : Le frontend supporte JWT, mais vous devez activer l'auth dans le backend si nécessaire.

## 🐛 Dépannage

### Le frontend ne se connecte pas au backend

1. Vérifiez que le backend tourne : http://localhost:8000/docs
2. Vérifiez `.env.local` : `VITE_API_URL=http://localhost:8000/api/v1`
3. Vérifiez la console navigateur pour les erreurs CORS

### Erreur CORS

1. Vérifiez `backend/app/config.py` : `cors_origins` inclut `http://localhost:5173`
2. Redémarrez le backend

### Les données ne s'affichent pas

1. Vérifiez `config.ts` : `USE_MOCK_DATA: false`
2. Vérifiez que des AO existent dans la base de données
3. Consultez les logs backend

## 📚 Documentation Complète

- `README-AOO-GOUVERNANCE.md` - Guide complet
- `INTEGRATION.md` - Détails d'intégration
- `SECURITY.md` - Sécurité et checklist production
- Backend API Docs : http://localhost:8000/docs
