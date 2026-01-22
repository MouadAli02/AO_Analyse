# Frontend - Adaptation au système de permissions simplifié

## 📋 Résumé des modifications

Le frontend a été mis à jour pour utiliser le nouveau système de permissions simplifié (2 permissions au lieu de 8).

## 🔧 Fichiers modifiés

### 1. Hook de permissions (`hooks/usePermissions.ts`)

**Interface AOPermission simplifiée** :
```typescript
export interface AOPermission {
  id: string;
  user_id: string;
  ao_id: string;
  can_view: boolean;    // ← Lecture
  can_edit: boolean;    // ← Modification (TOUT)
}
```

**Hook useAOPermissions simplifié** :
```typescript
export function useAOPermissions(aoId: string | undefined) {
  return {
    loading,
    error,
    canView: permissions?.can_view ?? false,
    canEdit: permissions?.can_edit ?? false,  // ← Remplace toutes les permissions granulaires
    hasAnyPermission: !!permissions,
  };
}
```

### 2. Page de gestion des permissions (`components/PermissionsPage.tsx`)

**Presets simplifiés** :
- ✅ **Lecteur** : Consultation uniquement (`can_view=true, can_edit=false`)
- ✅ **Éditeur** : Lecture + Modification complète (`can_view=true, can_edit=true`)

**Supprimé** :
- ❌ Éditeur Administratif
- ❌ Éditeur Technique
- ❌ Éditeur Financier
- ❌ Éditeur Complet
- ❌ Manager

**Badge de permission** :
- `can_edit=true` → Badge "Éditeur" (bleu)
- `can_edit=false` → Badge "Lecteur" (gris)

### 3. Détail d'un AO (`components/AODetail.tsx`)

**Avant** :
```typescript
const {
  canEditAdministrative,
  canEditTechnique,
  canEditFinanciere,
  canUploadDocuments,
  canDeleteDocuments,
  canChangeStatus,
} = useAOPermissions(data.id);
```

**Après** :
```typescript
const {
  canEdit,  // Une seule permission !
} = useAOPermissions(data.id);
```

**Utilisation unifiée** :
```tsx
<EnvelopeCard 
  canEdit={canEdit}      // ← Pour toutes les enveloppes
  canUpload={canEdit}    // ← Pour l'upload
  canDelete={canEdit}    // ← Pour la suppression
/>

<select onChange={handleStatusChange}>  {/* Affiché si canEdit */}
```

## 🎨 Interface utilisateur

### Page d'affectation des permissions

**Sélecteur de niveau simplifié** :
```
┌─────────────────────────────────────┐
│ Niveau de permission                │
│ ┌─────────────────────────────────┐ │
│ │ ⚪ Lecteur                       │ │
│ │ ⚪ Éditeur                       │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Description :                       │
│ Lecture + Modification (toutes      │
│ enveloppes, documents, statut)      │
└─────────────────────────────────────┘
```

### Liste des permissions

**Affichage des droits** :
```
┌──────────────────────────────────────┐
│ 👤 Jean Dupont                       │
│    jean.dupont@example.com           │
│    [Éditeur]                         │
│                                      │
│    👁️ Lecture  ✏️ Modification      │
└──────────────────────────────────────┘
```

## ⚠️ Points d'attention

### Migration des permissions existantes

Les utilisateurs ayant déjà des permissions verront :
- **Lecteur uniquement** : Si `can_edit=false` après migration
- **Éditeur complet** : Si `can_edit=true` après migration (avaient au moins une permission d'édition avant)

### Comportement de `can_edit`

Quand `can_edit=true`, l'utilisateur peut :
- ✅ Modifier toutes les enveloppes (administrative, technique, financière)
- ✅ Uploader des documents
- ✅ Supprimer des documents
- ✅ Changer le statut de l'AO
- ✅ Modifier les lots
- ✅ Ajouter/modifier/supprimer des documents requis

### Admin

Les administrateurs continuent d'avoir tous les droits automatiquement, sans restriction.

## 🧪 Tests recommandés

1. **Affectation d'un utilisateur**
   - Créer une permission en mode "Lecteur"
   - Vérifier que l'utilisateur ne peut que consulter
   - Modifier en "Éditeur"
   - Vérifier qu'il peut tout modifier

2. **Vérification des enveloppes**
   - En tant qu'éditeur, modifier chaque enveloppe (admin, tech, finance)
   - Uploader un document dans chaque enveloppe
   - Changer le statut de l'AO

3. **Révocation**
   - Révoquer une permission
   - Vérifier que l'utilisateur n'a plus accès

## 🔄 Compatibilité avec le backend

Le frontend est maintenant **parfaitement aligné** avec le backend :
- Backend : `can_view` + `can_edit`
- Frontend : `canView` + `canEdit`

Les appels API utilisent les bons champs de permissions.

## 📦 Déploiement

Aucune action spéciale requise :
1. ✅ Reconstruire le frontend : `npm run build`
2. ✅ Les permissions existantes en BDD sont déjà migrées
3. ✅ L'interface s'adaptera automatiquement

## ✨ Avantages

- **Simplicité** : Plus facile à comprendre pour les admins
- **Cohérence** : Aligné avec le backend
- **UX** : Interface plus claire avec 2 choix au lieu de 6
- **Maintenance** : Moins de code, moins de bugs
