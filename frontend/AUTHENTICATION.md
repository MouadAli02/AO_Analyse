# Organisation du code Frontend - Authentification

## Structure des fichiers

```
frontend/src/
├── api/
│   └── client.ts              # Client API pour les opérations métier (AO, documents)
├── components/
│   ├── Navbar.tsx             # Barre de navigation avec profil utilisateur
│   └── ProtectedRoute.tsx     # HOC pour protéger les routes
├── contexts/
│   └── AuthContext.tsx        # Context React pour l'état d'authentification
├── pages/
│   ├── LoginPage.tsx          # Page de connexion avec Google
│   ├── Dashboard.tsx          # Tableau de bord
│   ├── KanbanBoard.tsx        # Vue Kanban
│   └── TenderDetailView.tsx   # Détails d'un appel d'offres
├── services/
│   └── authService.ts         # Service d'authentification (Google OAuth2)
└── utils/
    └── api.ts                 # Utilitaires pour les requêtes HTTP
```

## Séparation des responsabilités

### 1. `authService.ts` - Service d'authentification
- `loginWithGoogle()` - Redirige vers Google OAuth2
- `handleGoogleCallback()` - Traite le retour de Google
- `saveAuth()` - Sauvegarde token et utilisateur dans le localStorage du navigateur (`auth_token` et `auth_user`)
- `getToken()` - Récupère le token JWT
- `getUser()` - Récupère l'utilisateur connecté
- `logout()` - Déconnexion
- `isAuthenticated()` - Vérifie l'état de connexion

### 2. `api.ts` - Utilitaires HTTP
- `apiRequest()` - Requêtes HTTP avec authentification automatique
- `apiUpload()` - Upload de fichiers avec authentification
- Gestion automatique du token Bearer
- Redirection automatique en cas d'erreur 401

### 3. `client.ts` - Client API métier
- Opérations sur les appels d'offres
- Gestion des documents
- Opérations CRUD
- Utilise `apiRequest()` pour toutes les requêtes

### 4. `AuthContext.tsx` - État global
- Gère l'état utilisateur dans toute l'application
- Fournit `user`, `token`, `isAuthenticated`, `login()`, `logout()`
- Synchronise avec localStorage

### 5. `ProtectedRoute.tsx` - Protection des routes
- Vérifie l'authentification avant d'afficher une page
- Redirige vers `/login` si non authentifié
- Affiche un loader pendant la vérification

## Flux d'authentification

1. **Utilisateur non connecté** → Redirigé vers `/login`
2. **Clic sur "Se connecter avec Google"** → `authService.loginWithGoogle()`
3. **Redirection vers Google** → Authentification OAuth2
4. **Retour avec code** → `authService.handleGoogleCallback(code)`
5. **Backend valide et retourne JWT** → `login(token, user)`
6. **Token stocké** → Toutes les requêtes incluent `Authorization: Bearer {token}`
7. **Accès aux pages protégées** → OK

## Avantages de cette organisation

✅ **Séparation claire des responsabilités**
✅ **Code réutilisable et testable**
✅ **Facile à maintenir et à étendre**
✅ **Gestion automatique de l'authentification sur toutes les requêtes**
✅ **Déconnexion automatique en cas de token invalide**
