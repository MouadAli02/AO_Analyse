# Système d'Upload Multiple de Documents Originaux

## Vue d'ensemble

Le système permet d'uploader plusieurs documents originaux lors de la création d'un Appel d'Offres (AO). Ces documents sont les fichiers sources fournis par le client (RC, cahier des charges, annexes, etc.).

## Fonctionnalités

### 1. Upload Multiple
- **Support de plusieurs fichiers** : Les utilisateurs peuvent sélectionner et uploader plusieurs documents en une seule fois
- **Formats acceptés** : PDF, ZIP, DOC, DOCX, XLS, XLSX
- **Interface intuitive** : Zone de drag & drop avec indication claire des formats acceptés
- **Validation** : Filtrage automatique des fichiers non conformes

### 2. Affichage des Documents
- **Liste visuelle** : Chaque document est affiché avec son icône, nom et taille
- **Badge "Original"** : Identification claire des documents sources
- **Barre de progression** : Indication du poids total des fichiers

### 3. Téléchargement
- **Accès direct** : Bouton de téléchargement pour chaque document
- **Preview PDF** : Les PDF s'ouvrent en mode inline dans le navigateur
- **Téléchargement forcé** : Les autres formats (DOC, XLS, ZIP) sont téléchargés directement

## Architecture

### Frontend (`aoo-gouvernance (1)/`)

#### Composants

**AddAOModal.tsx**
- Gère l'upload multiple de fichiers
- Affiche la liste des fichiers sélectionnés avec badge "Original"
- Validation des formats de fichiers
- Message informatif sur le traitement OCR

**OriginalDocuments.tsx**
- Nouveau composant pour afficher les documents originaux d'un AO
- Intégré dans la page de détail (AODetail.tsx)
- Gestion du téléchargement avec indicateur de chargement
- Affichage des icônes selon le type de fichier

**AODetail.tsx**
- Intègre le composant OriginalDocuments
- Affiche les documents dans la colonne latérale droite

#### Services

**api.ts**
```typescript
// Récupération de la liste des documents
getOriginalDocuments: async (id: string): Promise<string[]>

// Téléchargement d'un document
downloadDocument: async (id: string, filename: string): Promise<Blob>

// Upload de fichiers multiples
uploadFiles: async (files: File[], publicationDate?: string, publicationHeure?: string): Promise<AOData>
```

### Backend (`backend/app/api/v1/`)

#### Endpoints

**POST /appels-offres/upload**
- Accepte plusieurs fichiers en FormData
- Formats : PDF, ZIP, DOC, DOCX, XLS, XLSX
- Stocke les fichiers dans `data/input/ao_{uuid}/`
- Crée l'AO avec status "uploaded"

**GET /appels-offres/{ao_id}/original-documents**
- Retourne la liste des documents originaux
- Cherche dans `input/` puis `archive/` si nécessaire
- Format de réponse :
```json
{
  "data": [
    {
      "name": "RC.pdf",
      "size": 1024000,
      "url": "/api/v1/appels-offres/{id}/original-documents/RC.pdf"
    }
  ],
  "error": null
}
```

**GET /appels-offres/{ao_id}/original-documents/{filename}**
- Télécharge un document spécifique
- Détermine automatiquement le type MIME
- PDF en mode `inline`, autres en mode `attachment`
- Sécurité : vérifie que le fichier est dans le bon répertoire

## Flux de Travail

### 1. Création d'un AO
1. L'utilisateur ouvre le modal "Nouvel Appel d'Offres"
2. Sélectionne un ou plusieurs documents originaux
3. Les fichiers sont validés (format, taille)
4. Affichage de la liste avec badges "Original"
5. L'utilisateur clique sur "Créer l'AO"
6. Upload des fichiers vers le backend
7. Le backend sauvegarde les fichiers dans `data/input/ao_{uuid}/`
8. Création de l'AO en base de données
9. Déclenchement du traitement OCR automatique

### 2. Consultation des Documents
1. L'utilisateur ouvre un AO existant
2. Le composant OriginalDocuments charge la liste des fichiers
3. Affichage dans la section "Documents Originaux"
4. Clic sur le bouton de téléchargement
5. Le fichier est téléchargé ou prévisualisé (PDF)

## Améliorations Apportées

### Interface Utilisateur
- ✅ Label "Documents originaux" au lieu de "Documents"
- ✅ Indication "(Upload multiple supporté)"
- ✅ Message informatif sur le traitement OCR
- ✅ Badges "Original" sur chaque fichier
- ✅ Design moderne avec gradient bleu/indigo
- ✅ Icônes adaptées au type de fichier
- ✅ Info bulle sur le traitement automatique

### Backend
- ✅ Support de tous les formats (PDF, ZIP, DOC, DOCX, XLS, XLSX)
- ✅ Détection automatique du type MIME
- ✅ Gestion des fichiers dans archive/
- ✅ Exclusion des fichiers système (metadata.json)
- ✅ Sécurité renforcée sur l'accès aux fichiers

### Code Quality
- ✅ Composant réutilisable OriginalDocuments
- ✅ Gestion des erreurs améliorée
- ✅ Loading states avec spinners
- ✅ Messages d'erreur explicites
- ✅ Logging détaillé côté backend

## Configuration

### Variables d'Environnement
Aucune configuration spécifique requise. Le système utilise les paramètres existants :
- `settings.input_dir` : Répertoire de stockage des fichiers uploadés
- `CONFIG.API_BASE_URL` : URL de base de l'API

### Limites
- Taille maximale par fichier : Non définie (configurable au niveau serveur)
- Nombre de fichiers : Illimité
- Formats acceptés : PDF, ZIP, DOC, DOCX, XLS, XLSX

## Tests

### Test Manuel
1. Créer un nouvel AO avec plusieurs fichiers :
   - 1 PDF (Règlement de Consultation)
   - 1 ZIP (Plans et annexes)
   - 1 DOCX (Cahier des charges)
   
2. Vérifier l'upload et le traitement

3. Ouvrir l'AO créé et vérifier :
   - Les documents apparaissent dans "Documents Originaux"
   - Le téléchargement fonctionne
   - La preview PDF fonctionne

4. Vérifier les fichiers sur le serveur :
   - `data/input/ao_{uuid}/` contient les fichiers
   - Après traitement : `data/archive/ao_{uuid}/` contient les fichiers

## Dépannage

### Problème : Documents non affichés
- Vérifier que `ao.input_path` est défini en base de données
- Vérifier l'existence du répertoire `data/input/` ou `data/archive/`
- Consulter les logs backend pour les erreurs

### Problème : Téléchargement échoue
- Vérifier les permissions sur les fichiers
- Consulter les logs : "Erreur lors du téléchargement du fichier..."
- Vérifier le type MIME dans la réponse HTTP

### Problème : Upload échoue
- Vérifier les formats de fichiers
- Vérifier l'espace disque disponible
- Consulter les logs : "Erreur lors de l'upload..."

## Évolutions Futures

- [ ] Upload par drag & drop direct
- [ ] Barre de progression en temps réel
- [ ] Preview pour tous les types de documents
- [ ] Gestion des doublons
- [ ] Compression automatique des fichiers volumineux
- [ ] Support de plus de formats (RTF, TXT, etc.)
- [ ] Extraction de miniatures pour preview
- [ ] Système de tags/catégories pour les documents
