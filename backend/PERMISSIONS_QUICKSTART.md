# 🚀 Quick Start - Système de Permissions

## Installation en 3 étapes

### 1. Appliquer la migration

```bash
cd backend
alembic upgrade head
```

### 2. Démarrer le backend

```bash
uvicorn app.main:app --reload --port 8000
```

### 3. Tester les endpoints

Ouvrez http://localhost:8000/docs

## 🎯 Exemples d'utilisation

### Admin : Affecter un utilisateur à un AO

**Avec preset (recommandé)**

```bash
curl -X POST "http://localhost:8000/api/v1/admin/permissions/preset" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "uuid-de-l-utilisateur",
    "ao_id": "id-de-l-ao",
    "preset": "editor_admin",
    "notes": "Responsable administratif"
  }'
```

**Presets disponibles :**
- `viewer` - Lecture seule
- `editor_admin` - Éditer enveloppe administrative
- `editor_tech` - Éditer enveloppe technique
- `editor_finance` - Éditer enveloppe financière
- `editor_full` - Éditer toutes les enveloppes
- `manager` - Droits complets

**Permissions personnalisées**

```bash
curl -X POST "http://localhost:8000/api/v1/admin/permissions" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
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
    "notes": "Permissions spécifiques"
  }'
```

### Admin : Affecter plusieurs utilisateurs en masse

```bash
curl -X POST "http://localhost:8000/api/v1/admin/permissions/bulk" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "ao_id": "id-de-l-ao",
    "user_ids": ["user-id-1", "user-id-2", "user-id-3"],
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
  }'
```

### Admin : Voir qui a accès à un AO

```bash
curl -X GET "http://localhost:8000/api/v1/admin/permissions/ao/{ao_id}" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Admin : Modifier une permission

```bash
curl -X PATCH "http://localhost:8000/api/v1/admin/permissions/{permission_id}" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "can_edit_technique": true,
    "notes": "Permission étendue"
  }'
```

### Admin : Révoquer une permission

```bash
curl -X DELETE "http://localhost:8000/api/v1/admin/permissions/{permission_id}" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Utilisateur : Voir mes AO

```bash
curl -X GET "http://localhost:8000/api/v1/my/aos" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Utilisateur : Voir mes permissions

```bash
curl -X GET "http://localhost:8000/api/v1/my/permissions" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Utilisateur : Vérifier mes droits sur un AO

```bash
curl -X GET "http://localhost:8000/api/v1/my/aos/{ao_id}/permission" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## 🎨 Utilisation dans le code Python

### Protéger un endpoint avec vérification d'accès

```python
from fastapi import APIRouter, Depends
from app.core.permissions import require_ao_access
from app.models.ao_user_permission import AOUserPermission

router = APIRouter()

@router.get("/ao/{ao_id}")
async def get_ao(
    ao_id: str,
    permission: AOUserPermission = Depends(require_ao_access(ao_id))
):
    # L'utilisateur a accès garanti ici
    return {"ao_id": ao_id, "permission": permission}
```

### Protéger l'édition d'une enveloppe

```python
from app.core.permissions import require_envelope_edit
from app.schemas.permissions import EnvelopeType

@router.patch("/ao/{ao_id}/administrative")
async def update_administrative(
    ao_id: str,
    data: dict,
    permission: AOUserPermission = Depends(
        require_envelope_edit(ao_id, EnvelopeType.ADMINISTRATIVE)
    )
):
    # L'utilisateur peut modifier l'enveloppe administrative
    return {"status": "updated"}
```

### Vérifier une permission spécifique

```python
from app.core.permissions import require_permission

@router.post("/ao/{ao_id}/documents")
async def upload_document(
    ao_id: str,
    file: UploadFile,
    permission: AOUserPermission = Depends(
        require_permission(ao_id, "can_upload_documents")
    )
):
    # L'utilisateur peut uploader des documents
    return {"status": "uploaded"}
```

### Utiliser le service directement

```python
from app.services.permission_service import PermissionService
from app.schemas.permissions import EnvelopeType

# Vérifier l'accès
can_access = PermissionService.user_can_access_ao(db, user_id, ao_id)

# Vérifier l'édition d'enveloppe
can_edit = PermissionService.user_can_edit_envelope(
    db, user_id, ao_id, EnvelopeType.TECHNIQUE
)

# Vérifier une permission spécifique
PermissionService.check_permission(
    db, user_id, ao_id, "can_change_status", raise_exception=True
)
```

## 🧪 Tester avec le script de démo

```bash
cd backend
python demo_permissions.py
```

Le script de démo crée :
- 1 admin
- 3 utilisateurs (Alice, Bob, Charlie)
- 3 AO
- 6 permissions variées

Et permet de tester les vérifications de permissions.

## 📚 Documentation complète

- **Système complet** : [PERMISSIONS_SYSTEM.md](./PERMISSIONS_SYSTEM.md)
- **Intégration frontend** : [../FRONTEND_PERMISSIONS_INTEGRATION.md](../FRONTEND_PERMISSIONS_INTEGRATION.md)
- **Résumé implémentation** : [PERMISSIONS_IMPLEMENTATION_SUMMARY.md](./PERMISSIONS_IMPLEMENTATION_SUMMARY.md)

## ✅ Checklist de démarrage

- [ ] Migration appliquée (`alembic upgrade head`)
- [ ] Backend démarré
- [ ] Endpoints testés sur /docs
- [ ] Premier utilisateur affecté à un AO
- [ ] Permission vérifiée avec `/my/permissions`

## 🎉 C'est prêt !

Le système de permissions est maintenant opérationnel. Les admins peuvent affecter des utilisateurs aux AO avec des permissions granulaires par enveloppe.
