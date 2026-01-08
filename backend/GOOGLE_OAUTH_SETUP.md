# Guide de configuration Google OAuth2

## Étape 1 : Créer un projet Google Cloud

1. Accéder à https://console.cloud.google.com
2. Créer un nouveau projet ou sélectionner un projet existant
3. Activer l'API Google+ (Google People API)

## Étape 2 : Créer les identifiants OAuth2

1. Aller dans **APIs & Services** > **Credentials**
2. Cliquer sur **Create Credentials** > **OAuth client ID**
3. Choisir **Web application**
4. Configurer :
   - **Application type**: Web application
   - **Name**: AOO Gouvernance (ou autre nom de votre choix)
   - **Authorized JavaScript origins**: 
     - `http://localhost:8000`
     - `http://localhost:5173` (frontend dev)
     - `http://localhost:3000` (frontend dev alternatif)
   - **Authorized redirect URIs**:
     - `http://localhost:8000/api/v1/auth/google/callback`
     - `http://localhost:5173/login` (optionnel, pour le frontend)

5. Cliquer sur **Create**
6. Copier le **Client ID** et le **Client secret**

## Étape 3 : Configurer les variables d'environnement

Modifier le fichier `backend/.env` :

```env
# Google OAuth2 Configuration
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback
```

## Étape 4 : Appliquer la migration de la base de données

```bash
cd backend
alembic upgrade head
```

## Étape 5 : Installer les dépendances

```bash
cd backend
pip install -r requirements.txt
```

## Étape 6 : Démarrer le serveur backend

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

## Étape 7 : Tester l'authentification

1. Ouvrir le navigateur : `http://localhost:8000/api/v1/auth/google/login`
2. Se connecter avec un compte Google
3. Vous serez redirigé vers le callback qui retournera un JWT

## Configuration de production

Pour la production, modifier :

1. **Authorized JavaScript origins** et **Authorized redirect URIs** avec vos domaines de production
2. **backend/.env** :
   ```env
   GOOGLE_REDIRECT_URI=https://votre-domaine.com/api/v1/auth/google/callback
   ENVIRONMENT=production
   SECRET_KEY=une-clé-secrète-forte-générée-aléatoirement
   ```

## Sécurité

⚠️ **Important** :
- Ne jamais commiter les fichiers `.env` dans Git
- Utiliser des secrets forts en production
- Activer HTTPS en production
- Limiter les origines autorisées aux domaines de votre application

## Dépannage

### Erreur "redirect_uri_mismatch"
- Vérifier que l'URI de redirection dans `.env` correspond exactement à celle configurée dans Google Cloud Console

### Erreur "invalid_client"
- Vérifier que le Client ID et Client Secret sont corrects dans `.env`

### Erreur "access_denied"
- L'utilisateur a refusé l'autorisation, ou le compte Google n'est pas autorisé
