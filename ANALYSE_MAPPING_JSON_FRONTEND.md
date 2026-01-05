# 🔍 Analyse du mapping JSON ↔ Frontend

## 📊 Structure du JSON OCR généré

Voici la structure réelle du JSON produit par le système OCR :

```json
{
  "informations_generales": { ... },
  "conditions_financieres": { ... },
  "visite_lieux": { ... },
  "enveloppe_1": {
    "dossier_administratif": { documents_requis: [...] },
    "dossier_technique_qualification_env1": { documents_requis: [...] }
  },
  "enveloppe_2": {
    "offre_financiere": { documents_requis: [...] }
  },
  "enveloppe_3": {
    "offre_technique": { documents_requis: [...] },
    "equipe_projet": {
      "profils_exiges": [...],
      "documents_equipe": [...]
    }
  },
  "depot_physique_documents_demandes": { ... },
  "delais": { ... },
  "criteres_jugement": { ... },
  "clauses_eliminatoires": [...]
}
```

---

## ❌ Problèmes identifiés - Points d'entrée incorrects

### 1. 🗂️ **Enveloppes** - `EnvelopesSection.tsx`

#### ❌ Ce que le frontend cherche :
```typescript
const env1 = localData?.enveloppe_1;
const env2 = localData?.enveloppe_2_offre_financiere;  // ❌ INCORRECT
const env3 = localData?.enveloppe_3_offre_technique;    // ❌ INCORRECT

// Chemins recherchés :
'env1_admin': ['enveloppe_1', 'dossier_administratif', 'documents_requis'],
'env1_tech': ['enveloppe_1', 'dossier_technique', 'documents_requis'],  // ❌
'env2': ['enveloppe_2_offre_financiere', 'documents'],  // ❌
'env3_methodo': ['enveloppe_3_offre_technique', 'methodologie', 'documents_requis'],  // ❌
'env3_equipe': ['enveloppe_3_offre_technique', 'equipe_projet', 'documents_equipe'],  // ❌
```

#### ✅ Structure réelle du JSON :
```json
{
  "enveloppe_1": {
    "dossier_administratif": {
      "documents_requis": [...]
    },
    "dossier_technique_qualification_env1": {  // ⚠️ Nom différent !
      "documents_requis": [...]
    }
  },
  "enveloppe_2": {  // ⚠️ Pas de sous-clé "offre_financiere"
    "offre_financiere": {
      "documents_requis": [...]
    }
  },
  "enveloppe_3": {  // ⚠️ Pas de sous-clé "offre_technique"
    "offre_technique": {
      "documents_requis": [...]
    },
    "equipe_projet": {
      "profils_exiges": [...],
      "documents_equipe": [...]
    }
  }
}
```

#### 🔧 Solutions :

**Option 1 : Adapter le frontend** (recommandé)
```typescript
// EnvelopesSection.tsx - lignes 87-89
const env1 = localData?.enveloppe_1;
const env2 = localData?.enveloppe_2;  // ✅ Corriger
const env3 = localData?.enveloppe_3;  // ✅ Corriger

// Lignes 100-105 - Corriger les chemins
const paths: Record<string, string[]> = {
  'env1_admin': ['enveloppe_1', 'dossier_administratif', 'documents_requis'],
  'env1_tech': ['enveloppe_1', 'dossier_technique_qualification_env1', 'documents_requis'],  // ✅
  'env2': ['enveloppe_2', 'offre_financiere', 'documents_requis'],  // ✅
  'env3_methodo': ['enveloppe_3', 'offre_technique', 'documents_requis'],  // ✅
  'env3_equipe': ['enveloppe_3', 'equipe_projet', 'documents_equipe'],  // ✅
};
```

**Option 2 : Normaliser le JSON côté backend**
Transformer le JSON pour qu'il corresponde à ce que le frontend attend.

---

### 2. 👥 **Équipe Projet** - `TeamSection.tsx`

#### ❌ Ce que le frontend cherche :
```typescript
const equipe = data.enveloppe_3_offre_technique?.equipe_projet;  // ❌
const profils = equipe?.profils_exiges || [];
const documents = equipe?.documents_equipe || [];
```

#### ✅ Structure réelle du JSON :
```json
{
  "enveloppe_3": {
    "equipe_projet": {
      "profils_exiges": [
        {
          "profil": "Directeur de projet",
          "nombre": 1,
          "formation": "Bac+5 et plus",
          "experience": "15 ans ou plus...",
          "certifications_obligatoires": ["CISSP", "ISO 27001 LI", ...]
        },
        ...
      ],
      "documents_equipe": [...]
    }
  }
}
```

#### 🔧 Solution :
```typescript
// TeamSection.tsx - ligne 8
const equipe = data.enveloppe_3?.equipe_projet;  // ✅ Corriger
const profils = equipe?.profils_exiges || [];
const documents = equipe?.documents_equipe || [];
```

**Mapping des champs profils** :
```typescript
// Le JSON utilise :
profil.profil         // Nom du profil
profil.nombre         // Nombre requis
profil.formation      // Formation requise
profil.experience     // Expérience requise
profil.certifications_obligatoires  // Array de certifications

// Le frontend cherche parfois :
profil.role || profil.nom  // ❌ À corriger
```

---

### 3. 💰 **Financier** - `FinancialSection.tsx`

#### ❌ Ce que le frontend cherche :
```typescript
const garanties = data.garanties_financieres;  // ❌ N'existe pas !
const budget = data.informations_generales?.budget_estimatif;  // ❌ Pas dans le JSON
```

#### ✅ Structure réelle du JSON :
```json
{
  "conditions_financieres": {
    "cautionnement_provisoire": {
      "exige": true,
      "montant": 200000.0
    },
    "cautionnement_definitif": {
      "exige": true,
      "pourcentage": 3.0
    }
  }
}
```

#### 🔧 Solution :
```typescript
// FinancialSection.tsx - lignes 7-8
const conditions = data.conditions_financieres;  // ✅
const cautionnementProvisoire = conditions?.cautionnement_provisoire;
const cautionnementDefinitif = conditions?.cautionnement_definitif;

// Pas de budget dans ce JSON - il faudra l'extraire autrement ou l'ajouter
```

**Affichage recommandé** :
```tsx
<div>
  <h4>Cautionnement provisoire</h4>
  {cautionnementProvisoire?.exige && (
    <p>Montant : {cautionnementProvisoire.montant.toLocaleString('fr-MA')} DH</p>
  )}
</div>

<div>
  <h4>Cautionnement définitif</h4>
  {cautionnementDefinitif?.exige && (
    <p>Pourcentage : {cautionnementDefinitif.pourcentage}%</p>
  )}
</div>
```

---

### 4. ⏰ **Délais** - `DeadlinesSection.tsx`

#### ❌ Ce que le frontend cherche :
```typescript
const delais = data?.delais;
const info = data?.informations_generales;
const visite = data?.visite_lieux;
const depot = data?.depot_physique_documents_techniques;  // ❌ Nom incorrect
```

#### ✅ Structure réelle du JSON :
```json
{
  "informations_generales": {
    "dates": {
      "publication": { "date": "2026-01-22", "heure": "10:00:00" },
      "remise_plis": { "date": null, "heure": null },
      "ouverture_plis": { "date": "2026-01-22", "heure": "10:00:00" }
    },
    "duree_execution": "1 an reconductible jusqu'à 5 ans"
  },
  "delais": {
    "delai_execution": "1 an reconductible jusqu'à 5 ans",
    "delai_validite_offres": "60 jours à compter de la date de la séance d'ouverture des plis"
  },
  "visite_lieux": {
    "obligatoire": false,
    "date": null,
    "lieu_rdv": null,
    "sanction_non_participation": null,
    "documents_requis": []
  },
  "depot_physique_documents_demandes": {  // ⚠️ Nom différent !
    "requis": true,
    "documents_concernes": [...],
    "lieu_depot": "Bureau de la cellule...",
    "date_limite_depot": null
  }
}
```

#### 🔧 Solution :
```typescript
// DeadlinesSection.tsx - ligne 18
const delais = data?.delais;  // ✅ OK
const info = data?.informations_generales;  // ✅ OK
const visite = data?.visite_lieux;  // ✅ OK
const depot = data?.depot_physique_documents_demandes;  // ✅ Corriger

// Accès aux dates
const datePublication = info?.dates?.publication?.date;
const heurePublication = info?.dates?.publication?.heure;
const dateRemise = info?.dates?.remise_plis?.date;
const heureRemise = info?.dates?.remise_plis?.heure;
const dateOuverture = info?.dates?.ouverture_plis?.date;
const heureOuverture = info?.dates?.ouverture_plis?.heure;
```

---

### 5. 📊 **Critères** - `CriteriaSection.tsx`

#### ❌ Ce que le frontend cherche :
```typescript
const criteres = data?.criteres_jugement;
const clausesEliminatoires = data?.clauses_eliminatoires || [];

// Accès aux propriétés :
criteres?.type  // ❌ N'existe pas
criteres?.criteres  // ❌ Mauvaise structure
```

#### ✅ Structure réelle du JSON :
```json
{
  "criteres_jugement": {
    "evaluation_technique": {
      "requise": true,
      "note_max": 200,
      "criteres": [
        {
          "intitule": "Certification ISO27001, ISO 20000, ISO 9001 pour le SOC",
          "note_max": 20
        },
        {
          "intitule": "Démarche globale proposée...",
          "note_max": 75
        },
        {
          "intitule": "Qualification et compétences des intervenants",
          "note_max": 105
        }
      ]
    },
    "evaluation_financiere": {
      "requise": true,
      "mode_evaluation": "Préférence nationale accordée..."
    }
  },
  "clauses_eliminatoires": [
    "Personnes en liquidation judiciaire",
    "Personnes condamnées...",
    ...
  ]
}
```

#### 🔧 Solution :
```typescript
// CriteriaSection.tsx
const criteres = data?.criteres_jugement;
const evalTechnique = criteres?.evaluation_technique;
const evalFinanciere = criteres?.evaluation_financiere;
const clausesEliminatoires = data?.clauses_eliminatoires || [];

// Affichage :
{evalTechnique && (
  <div>
    <h4>Évaluation Technique</h4>
    <p>Note maximale : {evalTechnique.note_max}</p>
    
    <ul>
      {evalTechnique.criteres?.map((critere, index) => (
        <li key={index}>
          {critere.intitule} - {critere.note_max} points
        </li>
      ))}
    </ul>
  </div>
)}

{evalFinanciere && (
  <div>
    <h4>Évaluation Financière</h4>
    <p>{evalFinanciere.mode_evaluation}</p>
  </div>
)}
```

---

### 6. 📞 **Contact** - `ContactSection.tsx`

#### ❌ Problème :
Le JSON ne contient **aucune information de contact** !

```json
// ❌ Pas de champ "contact", "maitre_ouvrage", "responsable", etc.
```

#### 🔧 Solutions :

**Option 1 : Extraire du texte**
Les informations peuvent être dans `informations_generales.client` :
```typescript
const client = data?.informations_generales?.client;
// "Ministère de la Santé et de la Protection Sociale"
```

**Option 2 : Ajouter au parsing OCR**
Demander au système OCR d'extraire :
- Nom du contact
- Email
- Téléphone
- Adresse de dépôt

**Option 3 : Utiliser depot_physique**
```typescript
const depotInfo = data?.depot_physique_documents_demandes;
const lieuDepot = depotInfo?.lieu_depot;
// "Bureau de la cellule de coordination des marchés sis à Km 4.5 Avenue Hassan II..."
```

---

## 🎯 Résumé des corrections à apporter

### Dans le Frontend

| Fichier | Ligne(s) | Changement |
|---------|----------|------------|
| `EnvelopesSection.tsx` | 88-89 | `enveloppe_2_offre_financiere` → `enveloppe_2`<br/>`enveloppe_3_offre_technique` → `enveloppe_3` |
| `EnvelopesSection.tsx` | 101 | `dossier_technique` → `dossier_technique_qualification_env1` |
| `EnvelopesSection.tsx` | 102 | `['enveloppe_2_offre_financiere', 'documents']` → `['enveloppe_2', 'offre_financiere', 'documents_requis']` |
| `EnvelopesSection.tsx` | 103-104 | Retirer `_offre_technique` des chemins |
| `TeamSection.tsx` | 8 | `enveloppe_3_offre_technique` → `enveloppe_3` |
| `FinancialSection.tsx` | 7-8 | `garanties_financieres` → `conditions_financieres` |
| `DeadlinesSection.tsx` | 21 | `depot_physique_documents_techniques` → `depot_physique_documents_demandes` |
| `CriteriaSection.tsx` | 7-12 | Accéder à `evaluation_technique` et `evaluation_financiere` |
| `ContactSection.tsx` | - | Utiliser `informations_generales.client` et `depot_physique_documents_demandes.lieu_depot` |

---

## 📝 Mapping complet JSON → Frontend

```mermaid
graph TD
    JSON[JSON OCR] --> IG[informations_generales]
    JSON --> CF[conditions_financieres]
    JSON --> ENV1[enveloppe_1]
    JSON --> ENV2[enveloppe_2]
    JSON --> ENV3[enveloppe_3]
    JSON --> DELAIS[delais]
    JSON --> CRITERES[criteres_jugement]
    JSON --> DEPOT[depot_physique_documents_demandes]
    
    IG --> Dates[dates]
    IG --> Client[client]
    
    CF --> CautProv[cautionnement_provisoire]
    CF --> CautDef[cautionnement_definitif]
    
    ENV1 --> DossAdmin[dossier_administratif]
    ENV1 --> DossTech[dossier_technique_qualification_env1]
    
    ENV2 --> OffreFinan[offre_financiere]
    
    ENV3 --> OffreTech[offre_technique]
    ENV3 --> Equipe[equipe_projet]
    
    Equipe --> Profils[profils_exiges]
    Equipe --> DocEquipe[documents_equipe]
    
    CRITERES --> EvalTech[evaluation_technique]
    CRITERES --> EvalFinan[evaluation_financiere]
    
    EvalTech --> CriteresTech[criteres array]
    
    style JSON fill:#4fc3f7
    style ENV1 fill:#81c784
    style ENV2 fill:#ffb74d
    style ENV3 fill:#ba68c8
    style CF fill:#e57373
    style CRITERES fill:#64b5f6
```

---

## 🚀 Plan d'action

### Priorité 1 : Corrections immédiates (1-2h)
1. ✅ Corriger `EnvelopesSection.tsx` (chemins d'accès)
2. ✅ Corriger `TeamSection.tsx` (enlever `_offre_technique`)
3. ✅ Corriger `FinancialSection.tsx` (utiliser `conditions_financieres`)
4. ✅ Corriger `DeadlinesSection.tsx` (nom dépôt physique)
5. ✅ Corriger `CriteriaSection.tsx` (structure évaluation)

### Priorité 2 : Amélioration de l'affichage (2-4h)
1. Adapter les composants pour afficher les bonnes données
2. Ajouter des fallbacks pour les champs manquants
3. Gérer les cas où certaines sections sont vides

### Priorité 3 : Normalisation côté backend (optionnel)
1. Créer un service de transformation JSON
2. Mapper le JSON OCR vers le format attendu par le frontend
3. Ajouter les champs manquants (contact, etc.)

---

## 🧪 Fichier de test

Pour tester, créer un fichier `test-mapping.json` :

```json
{
  "informations_generales": {
    "client": "Test Client",
    "numero_ao": "TEST-001",
    "dates": {
      "publication": {"date": "2026-01-22", "heure": "10:00"},
      "remise_plis": {"date": "2026-02-15", "heure": "14:00"}
    }
  },
  "conditions_financieres": {
    "cautionnement_provisoire": {"exige": true, "montant": 100000}
  },
  "enveloppe_1": {
    "dossier_administratif": {
      "documents_requis": [{"document": "Test doc", "exigence": "Test"}]
    }
  },
  "enveloppe_3": {
    "equipe_projet": {
      "profils_exiges": [
        {
          "profil": "Chef de projet",
          "nombre": 1,
          "formation": "Bac+5",
          "experience": "5 ans",
          "certifications_obligatoires": ["PMP"]
        }
      ]
    }
  }
}
```
