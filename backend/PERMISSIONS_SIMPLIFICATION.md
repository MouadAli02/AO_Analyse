# Simplification du système de permissions - Résumé

## 📋 Vue d'ensemble

Le système de permissions a été simplifié pour ne garder que :
- ✅ **can_view** : Droit de lecture de l'AO
- ✅ **can_edit** : Droit de modification global (toutes enveloppes, documents, statut)

## 🗑️ Permissions supprimées

Les permissions granulaires suivantes ont été retirées :
- ❌ `can_edit_administrative` (enveloppe administrative)
- ❌ `can_edit_technique` (enveloppe technique)
- ❌ `can_edit_financiere` (enveloppe financière)
- ❌ `can_upload_documents` (upload de documents)
- ❌ `can_delete_documents` (suppression de documents)
- ❌ `can_change_status` (changement de statut)
- ❌ `can_view_documents` (lecture des documents)
- ❌ `can_export` (export des données)

## 🔧 Fichiers modifiés

### 1. Modèle de données
**`backend/app/models/ao_user_permission.py`**
- Suppression des 8 colonnes de permissions granulaires
- Conservation de `can_view` et ajout de `can_edit`
- Documentation mise à jour

### 2. Fonction de vérification
**`backend/app/api/v1/appels_offres.py`**
- `check_envelope_permission()` → `check_permission()`
- Nouveau paramètre : `require_edit: bool = False`
  - `False` : vérifie uniquement `can_view` (lecture)
  - `True` : vérifie `can_edit` (modification)
- Simplification de toutes les vérifications de permissions dans les endpoints :
  - `POST /` : Création avec permission auto
  - `PUT /{ao_id}` : Modification globale
  - `PATCH /{ao_id}/json-data` : Modification JSON
  - `PATCH /{ao_id}/status` : Changement de statut
  - `POST /upload` : Upload avec permission auto
  - `DELETE /{ao_id}` : Suppression (admin uniquement)

### 3. API Documents
**`backend/app/api/v1/documents.py`**
- Simplification de tous les endpoints :
  - `POST /{ao_id}/upload` : Vérifie `can_edit`
  - `DELETE /{ao_id}/file/{file_id}` : Vérifie `can_edit`
  - `POST /{ao_id}/enveloppe/{section_id}` : Vérifie `can_edit`
  - `PUT /{ao_id}/enveloppe/{section_id}/{index}` : Vérifie `can_edit`
  - `DELETE /{ao_id}/enveloppe/{section_id}/{index}` : Vérifie `can_edit`
- Suppression de la logique de vérification par enveloppe

### 4. Migration base de données
**`backend/alembic/versions/b7c9e1d4f2a3_simplify_permissions_system.py`**
- Migration automatique des permissions existantes
- `can_edit = TRUE` si l'utilisateur avait **AU MOINS UNE** permission d'édition
- Suppression des anciennes colonnes
- Fonction `downgrade()` pour revenir en arrière si nécessaire

## 🚀 Migration

### Étapes pour appliquer les changements

```bash
# 1. Arrêter le backend si nécessaire
cd backend

# 2. Appliquer la migration Alembic
alembic upgrade head

# 3. Redémarrer le backend
uvicorn app.main:app --reload --port 8000
```

### Vérification de la migration

```sql
-- Vérifier la structure de la table
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'ao_user_permissions';

-- Devrait montrer uniquement can_view et can_edit (plus les colonnes d'audit)

-- Vérifier les permissions migrées
SELECT user_id, ao_id, can_view, can_edit, granted_at
FROM ao_user_permissions
LIMIT 10;
```

## 📊 Impact

### Avant
```python
# Vérification granulaire par enveloppe
if section == "financiere":
    if not permission.can_edit_financiere:
        raise HTTPException(403, "Pas le droit...")
elif section == "technique":
    if not permission.can_edit_technique:
        raise HTTPException(403, "Pas le droit...")
# ... etc
```

### Après
```python
# Vérification simple et unifiée
await check_permission(db, user, ao_id, require_edit=True)
# C'est tout !
```

## ⚠️ Notes importantes

1. **Admin** : Les admins continuent d'avoir tous les droits automatiquement
2. **Lecture** : `can_view=True` permet de voir l'AO et ses documents
3. **Modification** : `can_edit=True` permet TOUTES les modifications (enveloppes, documents, statut)
4. **Auto-permission** : À la création ou upload d'un AO, l'utilisateur reçoit automatiquement `can_view=True` et `can_edit=True`
5. **Affectation** : Un admin peut affecter un utilisateur avec `can_view=True` uniquement (lecture seule) ou avec `can_edit=True` (modification)

## 🔄 Rollback

Si besoin de revenir en arrière :

```bash
# Revenir à la version précédente
alembic downgrade -1

# Cela restaurera les colonnes granulaires
# Les utilisateurs avec can_edit=True auront toutes les permissions granulaires
```

## ✅ Avantages

1. **Simplicité** : 2 permissions au lieu de 8
2. **Clarté** : Lecture vs Modification, c'est tout
3. **Maintenance** : Moins de code, moins de bugs
4. **Performance** : Moins de colonnes à vérifier
5. **UX** : Plus simple à comprendre pour les admins qui affectent des utilisateurs

## 📝 Recommandations frontend

Mettre à jour l'interface d'affectation des permissions pour ne montrer que :
- ☑️ **Lecture seule** (`can_view=True, can_edit=False`)
- ☑️ **Lecture et modification** (`can_view=True, can_edit=True`)

Supprimer les options granulaires par enveloppe qui n'existent plus.
