# Système de Permissions par AO

## Vue d'ensemble

Le système de permissions permet une gestion granulaire des accès aux Appels d'Offre (AO). Au lieu d'un simple système de rôles globaux, chaque utilisateur peut avoir des permissions spécifiques sur chaque AO.

## Architecture

### Modèle de données

**Table `ao_user_permissions`** :
- Relation many-to-many entre `users` et `appel_offres`
- Permissions granulaires par enveloppe
- Audit trail complet (qui a accordé, quand, révocations)

### Permissions disponibles

| Permission | Description |
|------------|-------------|
| `can_view` | Peut voir l'AO et ses données |
| `can_edit_administrative` | Peut modifier l'enveloppe administrative |
| `can_edit_technique` | Peut modifier l'enveloppe technique |
| `can_edit_financiere` | Peut modifier l'enveloppe financière |
| `can_view_documents` | Peut consulter les documents |
| `can_upload_documents` | Peut uploader de nouveaux documents |
| `can_delete_documents` | Peut supprimer des documents |
| `can_change_status` | Peut changer le statut business de l'AO |
| `can_export` | Peut exporter les données de l'AO |

## Rôles

### Admin
- **Accès** : Tous les AO (bypass des permissions)
- **Capacités** :
  - Créer/importer des AO
  - Affecter des utilisateurs aux AO
  - Définir les permissions de chaque utilisateur sur chaque AO
  - Révoquer les accès
  - Modifier toutes les enveloppes

### User (Standard)
- **Accès** : Uniquement les AO qui lui sont affectés
- **Capacités** : Définies par l'admin via les permissions
- **Restrictions** : Ne peut pas voir les AO non affectés

## Presets de permissions

Pour faciliter l'affectation, des presets prédéfinis sont disponibles :

### 1. **Viewer** (Lecture seule)
```json
{
  "can_view": true,
  "can_edit_administrative": false,
  "can_edit_technique": false,
  "can_edit_financiere": false,
  "can_view_documents": true,
  "can_upload_documents": false,
  "can_delete_documents": false,
  "can_change_status": false,
  "can_export": true
}
```

### 2. **Editor Admin** (Enveloppe administrative)
- Peut modifier uniquement l'enveloppe administrative
- Peut uploader des documents
- Lecture complète

### 3. **Editor Tech** (Enveloppe technique)
- Peut modifier uniquement l'enveloppe technique
- Peut uploader des documents
- Lecture complète

### 4. **Editor Finance** (Enveloppe financière)
- Peut modifier uniquement l'enveloppe financière
- Peut uploader des documents
- Lecture complète

### 5. **Editor Full** (Toutes les enveloppes)
- Peut modifier toutes les enveloppes
- Peut changer le statut
- Ne peut pas supprimer de documents

### 6. **Manager** (Droits complets)
- Tous les droits sauf la suppression définitive de l'AO

## API Endpoints

### Admin - Gestion des permissions

#### Créer une permission personnalisée
```http
POST /api/v1/admin/permissions
Content-Type: application/json

{
  "user_id": "uuid-de-l-utilisateur",
  "ao_id": "id-de-l-ao",
  "can_view": true,
  "can_edit_administrative": true,
  "can_edit_technique": false,
  "can_edit_financiere": false,
  "can_view_documents": true,
  "can_upload_documents": true,
  "can_delete_documents": false,
  "can_change_status": false,
  "can_export": true,
  "notes": "Responsable de l'enveloppe administrative"
}
```

#### Créer une permission avec preset
```http
POST /api/v1/admin/permissions/preset
Content-Type: application/json

{
  "user_id": "uuid-de-l-utilisateur",
  "ao_id": "id-de-l-ao",
  "preset": "editor_admin",
  "notes": "Gestionnaire administratif"
}
```

**Presets disponibles** :
- `viewer`
- `editor_admin`
- `editor_tech`
- `editor_finance`
- `editor_full`
- `manager`

#### Affecter plusieurs utilisateurs (bulk)
```http
POST /api/v1/admin/permissions/bulk
Content-Type: application/json

{
  "ao_id": "id-de-l-ao",
  "user_ids": ["uuid1", "uuid2", "uuid3"],
  "permissions": {
    "can_view": true,
    "can_edit_administrative": false,
    "can_edit_technique": false,
    "can_edit_financiere": false,
    "can_view_documents": true,
    "can_upload_documents": false,
    "can_delete_documents": false,
    "can_change_status": false,
    "can_export": true
  }
}
```

#### Lister les permissions d'un AO
```http
GET /api/v1/admin/permissions/ao/{ao_id}?include_revoked=false
```

#### Modifier une permission
```http
PATCH /api/v1/admin/permissions/{permission_id}
Content-Type: application/json

{
  "can_edit_technique": true,
  "notes": "Permission étendue à la technique"
}
```

#### Révoquer une permission
```http
DELETE /api/v1/admin/permissions/{permission_id}
```

### Utilisateur - Consulter ses permissions

#### Lister mes permissions
```http
GET /api/v1/my/permissions
```

#### Lister mes AO accessibles
```http
GET /api/v1/my/aos
```

#### Voir ma permission sur un AO spécifique
```http
GET /api/v1/my/aos/{ao_id}/permission
```

## Utilisation dans le code

### Vérifier les permissions dans les endpoints

```python
from app.core.permissions import PermissionChecker, require_ao_access, require_envelope_edit
from app.schemas.permissions import EnvelopeType

# Vérifier l'accès à un AO
@router.get("/ao/{ao_id}")
async def get_ao(
    ao_id: str,
    permission: AOUserPermission = Depends(require_ao_access(ao_id)),
    db: Session = Depends(get_db)
):
    # L'utilisateur a accès, continuer
    ...

# Vérifier la permission de modifier une enveloppe
@router.patch("/ao/{ao_id}/administrative")
async def update_administrative(
    ao_id: str,
    data: AdminUpdateSchema,
    permission: AOUserPermission = Depends(
        require_envelope_edit(ao_id, EnvelopeType.ADMINISTRATIVE)
    ),
    db: Session = Depends(get_db)
):
    # L'utilisateur peut modifier l'enveloppe administrative
    ...

# Vérifier une permission spécifique
@router.post("/ao/{ao_id}/documents")
async def upload_document(
    ao_id: str,
    file: UploadFile,
    permission: AOUserPermission = Depends(
        require_permission(ao_id, "can_upload_documents")
    ),
    db: Session = Depends(get_db)
):
    # L'utilisateur peut uploader des documents
    ...
```

### Utiliser le service de permissions

```python
from app.services.permission_service import PermissionService
from app.schemas.permissions import EnvelopeType

# Vérifier l'accès
can_access = PermissionService.user_can_access_ao(db, user_id, ao_id)

# Vérifier la permission d'édition d'enveloppe
can_edit = PermissionService.user_can_edit_envelope(
    db, user_id, ao_id, EnvelopeType.TECHNIQUE
)

# Vérifier une permission spécifique
has_perm = PermissionService.check_permission(
    db, user_id, ao_id, "can_change_status", raise_exception=True
)
```

## Filtrage des AO pour les utilisateurs

Les endpoints de listing d'AO doivent filtrer selon les permissions :

```python
from app.core.permissions import get_user_accessible_aos

@router.get("/aos")
async def list_aos(
    accessible_ao_ids: Optional[List[str]] = Depends(get_user_accessible_aos),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Si accessible_ao_ids est None, l'utilisateur est admin (accès à tout)
    # Sinon, filtrer par accessible_ao_ids
    
    if accessible_ao_ids is not None:
        query = select(AppelOffre).where(AppelOffre.id.in_(accessible_ao_ids))
    else:
        query = select(AppelOffre)
    
    result = await db.execute(query)
    aos = result.scalars().all()
    return aos
```

## Migration de la base de données

Pour activer le système de permissions, exécuter la migration :

```bash
cd backend
alembic upgrade head
```

Cela créera la table `ao_user_permissions` avec toutes les contraintes nécessaires.

## Workflow typique

### 1. Admin crée ou importe un AO
```http
POST /api/v1/appels-offres/upload
```

### 2. Admin affecte des utilisateurs à l'AO
```http
POST /api/v1/admin/permissions/preset
{
  "user_id": "user-123",
  "ao_id": "ao-456",
  "preset": "editor_admin"
}
```

### 3. Utilisateur consulte ses AO
```http
GET /api/v1/my/aos
```

### 4. Utilisateur modifie l'enveloppe autorisée
```http
PATCH /api/v1/appels-offres/{ao_id}/administrative
```

### 5. Admin ajuste les permissions si nécessaire
```http
PATCH /api/v1/admin/permissions/{permission_id}
{
  "can_edit_technique": true
}
```

## Bonnes pratiques

1. **Principe du moindre privilège** : N'accorder que les permissions strictement nécessaires
2. **Utiliser les presets** : Facilite la gestion et garantit la cohérence
3. **Documenter les permissions** : Utiliser le champ `notes` pour expliquer pourquoi une permission est accordée
4. **Audit régulier** : Vérifier périodiquement qui a accès à quoi
5. **Révocation plutôt que suppression** : Les permissions révoquées conservent l'historique

## Sécurité

- Les admins peuvent bypasser les permissions (configurable via `allow_admin_bypass`)
- Les utilisateurs ne peuvent jamais voir ou modifier les AO non affectés
- Toutes les actions sont loggées avec l'utilisateur qui les a effectuées
- Les permissions révoquées sont soft-deleted (avec timestamp de révocation)
- Contrainte d'unicité : un utilisateur ne peut avoir qu'une seule permission active par AO

## Limitations connues

1. Les permissions ne s'appliquent pas encore au niveau des documents individuels (seulement au niveau de l'AO)
2. Pas de système de groupes d'utilisateurs (chaque permission est individuelle)
3. Pas d'héritage de permissions entre AO

## Évolutions futures

- [ ] Système de groupes d'utilisateurs
- [ ] Templates de permissions réutilisables
- [ ] Permissions temporaires avec expiration
- [ ] Notifications par email lors de l'affectation/révocation
- [ ] Dashboard de visualisation des permissions
- [ ] Export des permissions en CSV
- [ ] Permissions au niveau des documents individuels
