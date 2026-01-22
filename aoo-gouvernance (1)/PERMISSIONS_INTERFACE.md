# 🎨 Interface de Gestion des Permissions - Frontend

## ✅ Ce qui a été créé

J'ai ajouté une **interface complète de gestion des permissions** dans le frontend React.

## 📍 Où se trouve la section de permissions ?

### Dans le menu utilisateur (en haut à droite)

Pour les **administrateurs**, deux nouveaux liens sont maintenant disponibles :

1. **Menu utilisateur** → **Gérer les utilisateurs** (existant)
2. **Menu utilisateur** → **Gérer les permissions** (nouveau) 🆕

![Menu Admin](path/to/screenshot)

### Route d'accès

- **URL** : `/admin/permissions`
- **Accessible** : Administrateurs uniquement
- **Navigation** : Via le menu utilisateur ou directement via l'URL

## 🎯 Fonctionnalités de l'interface

### Page principale (`/admin/permissions`)

**1. Sélection de l'AO**
- Dropdown pour choisir l'AO dont on veut gérer les permissions
- Affiche : numéro AO + statut business

**2. Liste des utilisateurs affectés**
- Affiche tous les utilisateurs ayant accès à l'AO sélectionné
- Pour chaque utilisateur :
  - 👤 Photo de profil
  - 📧 Nom et email
  - 🏷️ Badge du niveau de permission (Lecteur, Éditeur Admin, etc.)
  - 🔍 Détails des permissions accordées
  - 📝 Notes de l'admin
  - 📅 Date d'attribution
  - 🗑️ Bouton pour révoquer l'accès

**3. Bouton "Affecter un utilisateur"**
- Ouvre un modal pour assigner un nouvel utilisateur

### Modal d'affectation

Permet d'affecter rapidement un utilisateur avec :

1. **Sélection de l'utilisateur**
   - Dropdown des utilisateurs non encore affectés à cet AO
   - Affiche nom + email

2. **Niveau de permission (preset)**
   - **Lecteur** : Lecture seule + export
   - **Éditeur Administratif** : + Modifier enveloppe administrative
   - **Éditeur Technique** : + Modifier enveloppe technique
   - **Éditeur Financier** : + Modifier enveloppe financière
   - **Éditeur Complet** : + Modifier toutes les enveloppes
   - **Manager** : Droits complets (+ supprimer documents)

3. **Notes optionnelles**
   - Champ texte pour expliquer la raison de l'affectation

## 🎨 Design & UI/UX

### Style cohérent
- ✅ Utilise le même design que le reste de l'application
- ✅ Icônes Lucide React
- ✅ Tailwind CSS
- ✅ Composants réutilisables

### Badges de permissions
- Codes couleur pour identifier rapidement le niveau :
  - 🟣 **Manager** : Violet
  - 🔵 **Éditeur Complet** : Bleu
  - 🟢 **Éditeur Admin** : Vert
  - 🟡 **Éditeur Tech** : Jaune
  - 🟠 **Éditeur Finance** : Orange
  - ⚪ **Lecteur** : Gris

### Feedback utilisateur
- ✅ Loading states
- ✅ Messages d'erreur clairs
- ✅ Confirmations pour les actions critiques
- ✅ États vides avec call-to-action

## 📁 Fichiers créés/modifiés

### Nouveaux fichiers
```
aoo-gouvernance (1)/
└── components/
    └── PermissionsPage.tsx  🆕 (580+ lignes)
```

### Fichiers modifiés
```
aoo-gouvernance (1)/
├── App.tsx                   ✏️ (ajout de la route /admin/permissions)
├── components/
│   ├── AODashboard.tsx       ✏️ (ajout du prop onShowAdminPermissions)
│   └── UserMenu.tsx          ✏️ (ajout du lien "Gérer les permissions")
```

## 🚀 Comment l'utiliser

### Pour un Admin

**1. Accéder à la page**
```
Menu utilisateur (en haut à droite) 
  → "Gérer les permissions"
```

**2. Sélectionner un AO**
- Choisir l'AO dans la liste déroulante

**3. Affecter un utilisateur**
- Cliquer sur "Affecter un utilisateur"
- Sélectionner l'utilisateur
- Choisir le niveau de permission
- Ajouter des notes (optionnel)
- Cliquer sur "Affecter"

**4. Révoquer un accès**
- Cliquer sur l'icône 🗑️ à côté de l'utilisateur
- Confirmer la révocation

### Pour un User

Les utilisateurs normaux **ne voient pas** cette section (menu uniquement visible pour les admins).

## 🔄 Workflow typique

```
1. Admin crée/importe un AO
   ↓
2. Admin va dans "Gérer les permissions"
   ↓
3. Admin sélectionne l'AO
   ↓
4. Admin clique "Affecter un utilisateur"
   ↓
5. Admin choisit l'utilisateur et le niveau
   ↓
6. User peut maintenant accéder à l'AO
   avec les permissions définies
```

## 📊 Exemple d'utilisation

**Scénario** : Affecter Alice à l'AO-2026-001

1. Se connecter en tant qu'admin
2. Menu utilisateur → "Gérer les permissions"
3. Sélectionner "AO-2026-001" dans la liste
4. Cliquer "Affecter un utilisateur"
5. Sélectionner "Alice Martin (alice@example.com)"
6. Choisir "Éditeur Administratif"
7. Ajouter une note : "Responsable de l'enveloppe administrative"
8. Cliquer "Affecter"

✅ Alice a maintenant accès à l'AO-2026-001 et peut modifier l'enveloppe administrative !

## 🔗 Intégration avec le backend

L'interface communique avec les endpoints backend :

```typescript
// Lister les permissions d'un AO
GET /api/v1/admin/permissions/ao/{ao_id}

// Affecter avec preset
POST /api/v1/admin/permissions/preset
{
  user_id: "...",
  ao_id: "...",
  preset: "editor_admin",
  notes: "..."
}

// Révoquer une permission
DELETE /api/v1/admin/permissions/{permission_id}
```

## 🎯 Prochaines étapes

### À implémenter dans AODetail

Pour que les permissions soient effectivement appliquées, il faut :

1. **Filtrer les AO visibles** dans le dashboard
   - Utiliser `GET /api/v1/my/aos` au lieu de tout charger

2. **Vérifier les permissions dans AODetail**
   - Désactiver l'édition selon les permissions
   - Afficher/masquer les boutons selon les droits

3. **Créer un hook usePermissions**
```typescript
// hooks/usePermissions.ts
export function useAOPermission(aoId: string) {
  // Récupère et cache les permissions de l'user pour cet AO
  // Retourne { canEdit, canDelete, etc. }
}
```

Consultez [FRONTEND_PERMISSIONS_INTEGRATION.md](../FRONTEND_PERMISSIONS_INTEGRATION.md) pour le code complet.

## ✨ Résumé

Vous avez maintenant :

✅ Une interface complète de gestion des permissions
✅ Accessible via le menu admin
✅ Design cohérent avec l'application
✅ Presets rapides pour affecter des utilisateurs
✅ Visualisation claire des permissions accordées
✅ Révocation en un clic

**La section de permissions se trouve dans le menu utilisateur (en haut à droite) → "Gérer les permissions"** 🎉
