# Intégration avec le Backend

## Configuration

### 1. Variables d'environnement

Le fichier `.env.local` contient la configuration du backend :

```env
VITE_API_URL=http://localhost:8000/api/v1
```

### 2. Backend Configuration

Le backend doit être configuré pour accepter les requêtes CORS du frontend.

**Backend CORS** (déjà configuré dans `backend/app/config.py`) :
- `http://localhost:5173` (Vite dev server)
- `http://localhost:5174` (Vite dev server alternatif)
- `http://localhost:3000` (ancien frontend)

### 3. Sécurité

#### Headers de Sécurité
Le backend FastAPI inclut déjà :
- CORS configuré avec origines spécifiques
- Rate limiting pour éviter les abus
- Validation des données avec Pydantic
- Gestion des erreurs centralisée

#### Authentification
Pour ajouter l'authentification :

1. **Backend** : Routes protégées dans `backend/app/api/v1/auth.py`
2. **Frontend** : Ajouter l'intercepteur de token dans `services/api.ts`

```typescript
// Exemple d'ajout du token dans les headers
const headers = { 
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`
};
```

### 4. Routes API Disponibles

#### Appels d'Offres
- `GET /api/v1/appels-offres` - Liste tous les AOs
- `GET /api/v1/appels-offres/numero/{numero}` - Récupérer un AO par numéro
- `GET /api/v1/appels-offres/{id}` - Récupérer un AO par ID
- `PUT /api/v1/appels-offres/{id}` - Mettre à jour un AO
- `PATCH /api/v1/appels-offres/{id}/status` - Mettre à jour le statut

#### Documents
- `POST /api/v1/documents/{aoId}/upload` - Upload un document
- `GET /api/v1/documents/{aoId}/uploaded` - Liste des documents uploadés

#### Authentification (si activée)
- `POST /api/v1/auth/login` - Connexion
- `POST /api/v1/auth/logout` - Déconnexion
- `GET /api/v1/auth/me` - Utilisateur actuel

## Installation et Démarrage

### Backend
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd "aoo-gouvernance (1)"
npm install
npm run dev
```

Le frontend sera accessible sur `http://localhost:5173`

## Structure des Données

Le format des données échangées entre le frontend et le backend suit la structure définie dans `types.ts` et correspond aux schémas Pydantic du backend.

### Exemple de réponse API pour un AO :

```json
{
  "id": "uuid",
  "ao_number": "AO-2026-001",
  "status": "completed",
  "json_data": {
    "informations_generales": { ... },
    "lots": [ ... ],
    "enveloppe_1": { ... }
  }
}
```

## Troubleshooting

### Erreur CORS
Si vous rencontrez des erreurs CORS :
1. Vérifiez que le backend tourne sur le port 8000
2. Vérifiez que `VITE_API_URL` dans `.env.local` est correct
3. Vérifiez les CORS origins dans `backend/app/config.py`

### Erreur de connexion
Si le frontend ne peut pas se connecter au backend :
1. Vérifiez que le backend est démarré
2. Testez l'API directement : `http://localhost:8000/api/v1/health`
3. Vérifiez les logs du backend

### Données mockées
Pour activer/désactiver les données mockées, modifiez dans `config.ts` :
```typescript
USE_MOCK_DATA: false  // false = backend réel, true = mock
```
