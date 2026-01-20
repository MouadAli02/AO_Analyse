# Configuration de Sécurité - Backend AOO Gouvernance

## ✅ Mesures de Sécurité Implémentées

### 1. CORS (Cross-Origin Resource Sharing)
**Fichier**: `backend/app/main.py`

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,  # Origines autorisées
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

**Configuration** (`backend/app/config.py`):
- Production : Limiter aux domaines spécifiques uniquement
- Développement : `localhost:5173`, `localhost:8000`

### 2. Rate Limiting
**Implémenté avec**: `slowapi`

Protection contre les attaques par force brute et DDoS.

```python
limiter = Limiter(key_func=get_remote_address)
```

### 3. Validation des Données
**Pydantic Schemas**: Validation stricte de toutes les entrées

- Validation des types
- Validation des formats (email, UUID, etc.)
- Sanitization automatique

### 4. Authentification JWT (si activée)
**Fichier**: `backend/app/api/v1/auth.py`

- Tokens JWT avec expiration
- Refresh tokens pour sessions longues
- Hash sécurisé des mots de passe (bcrypt)

#### Configuration JWT:
```python
JWT_SECRET_KEY = settings.secret_key
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 7
```

### 5. Protection contre les Injections

#### SQL Injection
- **SQLAlchemy ORM** : Queries paramétrées automatiques
- Aucune requête SQL brute

#### NoSQL Injection
- Validation stricte avec Pydantic
- Pas d'accès direct à la base sans validation

### 6. Gestion des Fichiers Uploadés

**Validations** (`backend/app/services/upload_service.py`):
- Taille maximale : 50MB par fichier
- Types autorisés : PDF, images (PNG, JPG, JPEG)
- Checksum SHA256 pour éviter les doublons
- Scan antivirus (optionnel)

```python
ALLOWED_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg"]
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB
```

### 7. Headers de Sécurité HTTP

À ajouter dans la configuration production :

```python
# À ajouter dans app/main.py
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response
```

### 8. Secrets et Variables d'Environnement

**Ne JAMAIS commiter** dans Git :
- `.env` avec les secrets réels
- Clés API
- Mots de passe de base de données
- JWT secret keys

**Exemple `.env`**:
```env
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/ao_db
SECRET_KEY=your-super-secret-key-change-in-production
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

### 9. Logging et Audit

**Fichier**: `backend/app/models/audit.py`

Tous les événements importants sont loggés :
- Création/modification/suppression d'AO
- Tentatives de connexion
- Erreurs API
- Actions administratives

```python
class AuditLog(Base):
    id: UUID
    action: str
    user_id: str | None
    appel_offre_id: str | None
    ip_address: str | None
    user_agent: str | None
    timestamp: datetime
```

### 10. Protection des Routes Sensibles

**Middleware d'authentification**:
```python
from app.core.auth import get_current_user

@router.get("/admin/users")
async def list_users(current_user: User = Depends(get_current_user)):
    # Vérifier les permissions
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Accès refusé")
    # ...
```

## 🔒 Checklist Sécurité Production

### Backend
- [ ] Changer `SECRET_KEY` en production
- [ ] Activer HTTPS uniquement
- [ ] Configurer CORS avec domaines spécifiques
- [ ] Activer les headers de sécurité
- [ ] Configurer un pare-feu (firewall)
- [ ] Mettre à jour les dépendances régulièrement
- [ ] Activer les logs de sécurité
- [ ] Configurer des backups automatiques
- [ ] Limiter les taux de requêtes (rate limiting)
- [ ] Utiliser un reverse proxy (Nginx/Caddy)

### Frontend
- [ ] Utiliser HTTPS uniquement
- [ ] Ne pas stocker de données sensibles dans localStorage
- [ ] Valider toutes les entrées utilisateur
- [ ] Implémenter un timeout de session
- [ ] Désactiver `USE_MOCK_DATA` en production
- [ ] Minifier et obfusquer le code
- [ ] Configurer Content Security Policy (CSP)

### Base de Données
- [ ] Utiliser des mots de passe forts
- [ ] Limiter les accès réseau
- [ ] Activer SSL/TLS pour les connexions
- [ ] Backups réguliers et testés
- [ ] Chiffrement des données sensibles

## 📚 Ressources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [FastAPI Security](https://fastapi.tiangolo.com/tutorial/security/)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)

## 🚨 Signalement de Vulnérabilité

Si vous découvrez une faille de sécurité, merci de la signaler de manière responsable en contactant l'équipe de développement.
