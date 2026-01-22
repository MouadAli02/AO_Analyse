# 🔄 Migration des Endpoints Existants vers le Système de Permissions

## Vue d'ensemble

Ce document explique comment adapter les endpoints existants pour utiliser le nouveau système de permissions par AO.

## Principe général

**Avant** : Vérification basique du rôle (`admin` vs `user`)
**Après** : Vérification granulaire par AO et par type d'action

## Exemples de migration

### 1. Endpoint de listing des AO

#### ❌ Avant (tous les users voient tous les AO)

```python
@router.get("/appels-offres")
async def list_aos(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(AppelOffre))
    aos = result.scalars().all()
    return aos
```

#### ✅ Après (filtrage selon les permissions)

```python
from app.core.permissions import get_user_accessible_aos

@router.get("/appels-offres")
async def list_aos(
    accessible_ao_ids: Optional[List[str]] = Depends(get_user_accessible_aos),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Si accessible_ao_ids est None, c'est un admin (accès à tout)
    # Sinon, filtrer par les AO accessibles
    
    if accessible_ao_ids is not None:
        query = select(AppelOffre).where(AppelOffre.id.in_(accessible_ao_ids))
    else:
        query = select(AppelOffre)
    
    result = await db.execute(query)
    aos = result.scalars().all()
    return aos
```

### 2. Endpoint de détail d'un AO

#### ❌ Avant

```python
@router.get("/appels-offres/{ao_id}")
async def get_ao(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(AppelOffre).where(AppelOffre.id == ao_id))
    ao = result.scalar_one_or_none()
    
    if not ao:
        raise HTTPException(status_code=404, detail="AO not found")
    
    return ao
```

#### ✅ Après

```python
from app.core.permissions import require_ao_access
from app.models.ao_user_permission import AOUserPermission

@router.get("/appels-offres/{ao_id}")
async def get_ao(
    ao_id: str,
    permission: AOUserPermission = Depends(require_ao_access(ao_id)),
    db: AsyncSession = Depends(get_db)
):
    # Si on arrive ici, l'utilisateur a accès (vérifié par la dépendance)
    result = await db.execute(select(AppelOffre).where(AppelOffre.id == ao_id))
    ao = result.scalar_one_or_none()
    
    if not ao:
        raise HTTPException(status_code=404, detail="AO not found")
    
    return ao
```

### 3. Endpoint de modification d'enveloppe administrative

#### ❌ Avant

```python
@router.patch("/appels-offres/{ao_id}/administrative")
async def update_administrative(
    ao_id: str,
    data: AdminUpdateSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Pas de vérification spécifique
    # Modifier l'enveloppe...
    return {"status": "updated"}
```

#### ✅ Après

```python
from app.core.permissions import require_envelope_edit
from app.schemas.permissions import EnvelopeType

@router.patch("/appels-offres/{ao_id}/administrative")
async def update_administrative(
    ao_id: str,
    data: AdminUpdateSchema,
    permission: AOUserPermission = Depends(
        require_envelope_edit(ao_id, EnvelopeType.ADMINISTRATIVE)
    ),
    db: AsyncSession = Depends(get_db)
):
    # Si on arrive ici, l'utilisateur peut modifier l'enveloppe administrative
    # Modifier l'enveloppe...
    return {"status": "updated"}
```

### 4. Endpoint d'upload de document

#### ❌ Avant

```python
@router.post("/appels-offres/{ao_id}/documents")
async def upload_document(
    ao_id: str,
    file: UploadFile,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Tous les users peuvent uploader
    # Uploader le document...
    return {"status": "uploaded"}
```

#### ✅ Après

```python
from app.core.permissions import require_permission

@router.post("/appels-offres/{ao_id}/documents")
async def upload_document(
    ao_id: str,
    file: UploadFile,
    permission: AOUserPermission = Depends(
        require_permission(ao_id, "can_upload_documents")
    ),
    db: AsyncSession = Depends(get_db)
):
    # Si on arrive ici, l'utilisateur peut uploader des documents
    # Uploader le document...
    return {"status": "uploaded"}
```

### 5. Endpoint de suppression de document

#### ❌ Avant

```python
@router.delete("/appels-offres/{ao_id}/documents/{doc_id}")
async def delete_document(
    ao_id: str,
    doc_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Seuls les admins peuvent supprimer
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Forbidden")
    
    # Supprimer le document...
    return {"status": "deleted"}
```

#### ✅ Après

```python
from app.core.permissions import require_permission

@router.delete("/appels-offres/{ao_id}/documents/{doc_id}")
async def delete_document(
    ao_id: str,
    doc_id: str,
    permission: AOUserPermission = Depends(
        require_permission(ao_id, "can_delete_documents")
    ),
    db: AsyncSession = Depends(get_db)
):
    # Si on arrive ici, l'utilisateur peut supprimer des documents
    # Supprimer le document...
    return {"status": "deleted"}
```

### 6. Endpoint de changement de statut

#### ❌ Avant

```python
@router.patch("/appels-offres/{ao_id}/status")
async def change_status(
    ao_id: str,
    new_status: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Changer le statut...
    return {"status": "updated"}
```

#### ✅ Après

```python
from app.core.permissions import require_permission

@router.patch("/appels-offres/{ao_id}/status")
async def change_status(
    ao_id: str,
    new_status: str,
    permission: AOUserPermission = Depends(
        require_permission(ao_id, "can_change_status")
    ),
    db: AsyncSession = Depends(get_db)
):
    # Si on arrive ici, l'utilisateur peut changer le statut
    # Changer le statut...
    return {"status": "updated"}
```

### 7. Endpoint d'export

#### ❌ Avant

```python
@router.get("/appels-offres/{ao_id}/export")
async def export_ao(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Exporter...
    return file_response
```

#### ✅ Après

```python
from app.core.permissions import require_permission

@router.get("/appels-offres/{ao_id}/export")
async def export_ao(
    ao_id: str,
    permission: AOUserPermission = Depends(
        require_permission(ao_id, "can_export")
    ),
    db: AsyncSession = Depends(get_db)
):
    # Si on arrive ici, l'utilisateur peut exporter
    # Exporter...
    return file_response
```

## Vérifications multiples

Si un endpoint nécessite plusieurs vérifications, vous pouvez :

### Option 1 : Utiliser le service directement

```python
from app.services.permission_service import PermissionService

@router.post("/appels-offres/{ao_id}/complex-action")
async def complex_action(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Vérifier plusieurs permissions
    PermissionService.check_permission(db, current_user.id, ao_id, "can_view")
    PermissionService.check_permission(db, current_user.id, ao_id, "can_edit_administrative")
    
    # Faire l'action...
    return {"status": "done"}
```

### Option 2 : Créer une dépendance personnalisée

```python
def require_multiple_permissions(ao_id: str):
    def checker(
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user)
    ):
        if current_user.role == "admin":
            return True
        
        permission = PermissionService.get_user_permission(db, current_user.id, ao_id)
        if not permission:
            raise HTTPException(status_code=403, detail="No access")
        
        if not (permission.can_edit_administrative and permission.can_edit_technique):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        
        return permission
    
    return checker

@router.post("/appels-offres/{ao_id}/complex-action")
async def complex_action(
    ao_id: str,
    permission = Depends(require_multiple_permissions(ao_id)),
    db: AsyncSession = Depends(get_db)
):
    # Faire l'action...
    return {"status": "done"}
```

## Gestion des admins

Les admins ont **tous les droits** par défaut grâce à `allow_admin_bypass=True` dans `PermissionChecker`.

Si vous voulez forcer les admins à aussi avoir des permissions explicites :

```python
# Dans app/core/permissions.py
return PermissionChecker(
    ao_id=ao_id,
    required_permission="can_view",
    allow_admin_bypass=False  # Forcer la vérification même pour les admins
)
```

## Checklist de migration

Pour chaque endpoint :

- [ ] Identifier le type d'action (view, edit, upload, delete, etc.)
- [ ] Choisir la dépendance appropriée :
  - `require_ao_access()` pour la lecture
  - `require_envelope_edit()` pour l'édition d'enveloppe
  - `require_permission()` pour les autres actions
- [ ] Ajouter la dépendance dans les paramètres de la fonction
- [ ] Supprimer les anciennes vérifications de rôle
- [ ] Tester avec un utilisateur ayant les permissions
- [ ] Tester avec un utilisateur sans les permissions (doit retourner 403)

## Endpoints à migrer

### Priorité haute (accès sensible)
- [ ] `GET /appels-offres` - Listing (filtrage)
- [ ] `GET /appels-offres/{ao_id}` - Détail (vérification accès)
- [ ] `PATCH /appels-offres/{ao_id}/administrative` - Édition admin
- [ ] `PATCH /appels-offres/{ao_id}/technique` - Édition tech
- [ ] `PATCH /appels-offres/{ao_id}/financiere` - Édition finance

### Priorité moyenne (actions spécifiques)
- [ ] `POST /appels-offres/{ao_id}/documents` - Upload
- [ ] `DELETE /appels-offres/{ao_id}/documents/{doc_id}` - Suppression
- [ ] `PATCH /appels-offres/{ao_id}/status` - Changement statut
- [ ] `GET /appels-offres/{ao_id}/export` - Export

### Priorité basse (lecture seule)
- [ ] `GET /appels-offres/{ao_id}/documents` - Liste documents
- [ ] `GET /appels-offres/{ao_id}/history` - Historique

## Testing

Après migration, tester :

1. **Avec un admin** : Doit avoir accès à tout
2. **Avec un user ayant la permission** : Doit avoir accès
3. **Avec un user n'ayant pas la permission** : Doit retourner 403
4. **Avec un user n'ayant aucune permission sur l'AO** : Doit retourner 403

## Notes importantes

⚠️ **Rétrocompatibilité** : Si vous avez déjà des AO en production, les utilisateurs existants n'auront aucune permission. Vous devrez :
1. Soit créer des permissions pour tous les utilisateurs existants
2. Soit gérer une période de transition où les anciens AO restent accessibles à tous

💡 **Astuce** : Vous pouvez créer un script de migration pour attribuer automatiquement des permissions aux utilisateurs existants selon leur rôle actuel.

```python
# Script de migration (exemple)
from app.services.permission_service import PermissionService
from app.schemas.permissions import AOPermissionPreset

def migrate_existing_aos():
    db = SessionLocal()
    
    # Récupérer tous les AO sans permissions
    aos_without_permissions = db.query(AppelOffre).all()
    
    # Récupérer tous les users
    users = db.query(User).filter(User.role == "user", User.is_approved == True).all()
    
    # Affecter tous les users à tous les AO avec preset "viewer"
    admin = db.query(User).filter(User.role == "admin").first()
    
    for ao in aos_without_permissions:
        for user in users:
            try:
                PermissionService.create_permission_from_preset(
                    db, user.id, ao.id, AOPermissionPreset.VIEWER, admin.id,
                    notes="Migration automatique - accès legacy"
                )
            except:
                pass  # Ignorer les doublons
    
    db.close()
```

## Support

Pour toute question sur la migration, consultez :
- [PERMISSIONS_SYSTEM.md](./PERMISSIONS_SYSTEM.md) - Documentation complète
- [PERMISSIONS_QUICKSTART.md](./PERMISSIONS_QUICKSTART.md) - Quick start
