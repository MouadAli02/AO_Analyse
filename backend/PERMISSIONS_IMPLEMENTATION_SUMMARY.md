# 🎯 Système de Permissions par AO - Implémentation Complète

## ✅ Ce qui a été créé

### 1. **Modèles de données** (`backend/app/models/`)
- ✅ `ao_user_permission.py` - Table de permissions avec relations et audit trail complet
- ✅ Contrainte d'unicité user/AO
- ✅ Soft delete avec `revoked_at`

### 2. **Schémas Pydantic** (`backend/app/schemas/`)
- ✅ `permissions.py` - Tous les schémas pour les permissions
- ✅ Presets prédéfinis (Viewer, Editor Admin/Tech/Finance, Editor Full, Manager)
- ✅ Schémas pour création, mise à jour, bulk assignment

### 3. **Services** (`backend/app/services/`)
- ✅ `permission_service.py` - Logique métier complète
  - Création de permissions (custom et presets)
  - Vérifications d'accès et de permissions
  - Récupération des AO par utilisateur
  - Révocation de permissions
  - Bulk assignment

### 4. **API Endpoints** (`backend/app/api/v1/`)
- ✅ `admin.py` - Endpoints admin enrichis
  - POST `/admin/permissions` - Créer une permission custom
  - POST `/admin/permissions/preset` - Créer avec preset
  - POST `/admin/permissions/bulk` - Affecter plusieurs utilisateurs
  - GET `/admin/permissions/ao/{ao_id}` - Lister les permissions d'un AO
  - PATCH `/admin/permissions/{id}` - Modifier une permission
  - DELETE `/admin/permissions/{id}` - Révoquer une permission

- ✅ `my_permissions.py` - Endpoints utilisateur
  - GET `/my/permissions` - Mes permissions
  - GET `/my/aos` - Mes AO accessibles
  - GET `/my/aos/{ao_id}/permission` - Ma permission sur un AO

### 5. **Helpers et Dépendances** (`backend/app/core/`)
- ✅ `permissions.py` - Helpers pour vérifier les permissions
  - `PermissionChecker` - Classe pour vérifier les permissions
  - `require_ao_access()` - Dépendance FastAPI pour l'accès
  - `require_envelope_edit()` - Dépendance pour l'édition d'enveloppe
  - `require_permission()` - Dépendance générique
  - `get_user_accessible_aos()` - Récupérer les AO accessibles

### 6. **Migration de base de données**
- ✅ `alembic/versions/9f3e4d2a1b5c_add_ao_user_permissions_table.py`

### 7. **Documentation**
- ✅ `PERMISSIONS_SYSTEM.md` - Documentation complète du système
- ✅ `FRONTEND_PERMISSIONS_INTEGRATION.md` - Guide d'intégration frontend
- ✅ `demo_permissions.py` - Script de démonstration interactif

### 8. **Tests**
- ✅ `tests/test_services/test_permission_service.py` - Tests unitaires complets

## 🚀 Comment démarrer

### 1. Appliquer la migration

```bash
cd backend
alembic upgrade head
```

### 2. Tester avec le script de démo (optionnel)

```bash
cd backend
python demo_permissions.py
```

Menu interactif pour :
- Créer des données de test
- Tester les vérifications de permissions
- Afficher toutes les permissions

### 3. Démarrer le backend

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

### 4. Vérifier les endpoints

Ouvrez http://localhost:8000/docs pour voir la documentation Swagger avec les nouveaux endpoints.

## 📋 Workflow d'utilisation

### En tant qu'Admin

1. **Créer ou importer un AO**
```bash
POST /api/v1/appels-offres/upload
```

2. **Affecter un utilisateur avec un preset**
```bash
POST /api/v1/admin/permissions/preset
{
  "user_id": "uuid-user",
  "ao_id": "id-ao",
  "preset": "editor_admin"
}
```

3. **Voir qui a accès à un AO**
```bash
GET /api/v1/admin/permissions/ao/{ao_id}
```

4. **Modifier les permissions**
```bash
PATCH /api/v1/admin/permissions/{permission_id}
{
  "can_edit_technique": true
}
```

5. **Révoquer l'accès**
```bash
DELETE /api/v1/admin/permissions/{permission_id}
```

### En tant qu'Utilisateur

1. **Voir mes AO accessibles**
```bash
GET /api/v1/my/aos
```

2. **Voir mes permissions**
```bash
GET /api/v1/my/permissions
```

3. **Vérifier mes droits sur un AO**
```bash
GET /api/v1/my/aos/{ao_id}/permission
```

## 🔐 Presets disponibles

| Preset | Description | Permissions |
|--------|-------------|-------------|
| `viewer` | Lecture seule | Voir l'AO et les documents, exporter |
| `editor_admin` | Enveloppe administrative | + Modifier enveloppe admin, uploader docs |
| `editor_tech` | Enveloppe technique | + Modifier enveloppe technique, uploader docs |
| `editor_finance` | Enveloppe financière | + Modifier enveloppe financière, uploader docs |
| `editor_full` | Toutes les enveloppes | + Modifier toutes les enveloppes, changer statut |
| `manager` | Droits complets | + Supprimer des documents |

## 🎨 Intégration Frontend

Consultez [FRONTEND_PERMISSIONS_INTEGRATION.md](../FRONTEND_PERMISSIONS_INTEGRATION.md) pour :
- Types TypeScript
- Services API
- Hooks React
- Composants UI
- Protection de routes

## 🔒 Sécurité

### Points clés

✅ **Isolation par AO** - Un utilisateur ne voit que ses AO
✅ **Permissions granulaires** - Contrôle fin par enveloppe
✅ **Audit trail** - Qui a donné quelle permission, quand
✅ **Soft delete** - Les permissions révoquées restent en historique
✅ **Admin bypass** - Les admins ont accès à tout (configurable)
✅ **Unicité** - Une seule permission active par user/AO

### Vérifications

```python
# Dans vos endpoints, utilisez les dépendances
from app.core.permissions import require_ao_access, require_envelope_edit

@router.get("/ao/{ao_id}")
async def get_ao(
    ao_id: str,
    permission: AOUserPermission = Depends(require_ao_access(ao_id))
):
    # L'utilisateur a accès garanti ici
    ...

@router.patch("/ao/{ao_id}/administrative")
async def update_admin(
    ao_id: str,
    permission: AOUserPermission = Depends(
        require_envelope_edit(ao_id, EnvelopeType.ADMINISTRATIVE)
    )
):
    # L'utilisateur peut modifier l'enveloppe administrative
    ...
```

## 📊 Structure de la base

```
ao_user_permissions
├── id (UUID, PK)
├── user_id (UUID, FK → users)
├── ao_id (String, FK → appel_offres)
├── can_view (Boolean)
├── can_edit_administrative (Boolean)
├── can_edit_technique (Boolean)
├── can_edit_financiere (Boolean)
├── can_view_documents (Boolean)
├── can_upload_documents (Boolean)
├── can_delete_documents (Boolean)
├── can_change_status (Boolean)
├── can_export (Boolean)
├── custom_permissions (JSONB, nullable)
├── notes (String, nullable)
├── granted_by (UUID, FK → users)
├── granted_at (DateTime)
├── updated_at (DateTime)
├── revoked_at (DateTime, nullable)
└── UNIQUE(user_id, ao_id)
```

## 🧪 Tests

Exécuter les tests :

```bash
cd backend
pytest tests/test_services/test_permission_service.py -v
```

Tests couverts :
- ✅ Création de permissions
- ✅ Presets de permissions
- ✅ Vérifications d'accès
- ✅ Édition d'enveloppes
- ✅ Révocation
- ✅ Unicité user/AO
- ✅ Listing des permissions

## 📝 Prochaines étapes

### Backend
- [ ] Adapter les endpoints AO existants pour utiliser les permissions
- [ ] Ajouter des notifications email lors des affectations/révocations
- [ ] Logger les actions dans la table audit_log

### Frontend
- [ ] Créer les composants d'administration des permissions
- [ ] Intégrer les vérifications dans AODetail
- [ ] Ajouter un dashboard de visualisation des permissions
- [ ] Protéger les routes selon les permissions

### Améliorations futures
- [ ] Système de groupes d'utilisateurs
- [ ] Templates de permissions réutilisables
- [ ] Permissions temporaires avec expiration
- [ ] Export des permissions en CSV
- [ ] Permissions au niveau des documents individuels

## 🆘 Support

Pour toute question :
1. Consultez [PERMISSIONS_SYSTEM.md](./PERMISSIONS_SYSTEM.md) pour la doc complète
2. Consultez [FRONTEND_PERMISSIONS_INTEGRATION.md](../FRONTEND_PERMISSIONS_INTEGRATION.md) pour l'intégration frontend
3. Testez avec `demo_permissions.py`

## 📄 Licence

Conforme à la licence du projet principal.

---

**🎉 Le système de permissions est maintenant opérationnel !**

Admin : Contrôle total sur les affectations
Users : Accès uniquement aux AO affectés avec permissions granulaires
