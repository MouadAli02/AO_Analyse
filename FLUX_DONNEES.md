# Flux de Données : Backend ↔ Frontend

## Vue d'ensemble

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐     ┌────────────┐
│   PDF       │────▶│  OCR + LLM   │────▶│   Database   │────▶│  Frontend  │
│   Uploads   │     │  Processing  │     │  PostgreSQL  │     │   React    │
└─────────────┘     └──────────────┘     └──────────────┘     └────────────┘
```

---

## 🔄 Flux Complet de Données

### **Étape 1 : Upload PDF → Backend**

#### Frontend → Backend
**Fichier Frontend** : `frontend/src/api/client.ts`
```typescript
// Le frontend n'a PAS encore d'endpoint d'upload implémenté dans client.ts
// Mais le backend expose l'endpoint
```

**Endpoint Backend** : `backend/app/api/v1/appels_offres.py` (ligne 453)
```python
@router.post("/upload", response_model=ApiResponse)
async def upload_pdfs(files: List[UploadFile], db: AsyncSession):
    """
    1. Valide que tous les fichiers sont des PDFs
    2. Génère un UUID pour l'AO (ex: ao_6b951650-...)
    3. Crée le dossier: backend/input/ao_{uuid}/
    4. Sauvegarde les PDFs dans ce dossier
    5. Crée l'entrée en DB avec status="uploaded"
    """
    ao_id = str(uuid4())
    input_path = settings.input_dir / f"ao_{ao_id}"
    
    # Création AO en DB
    ao = AppelOffre(
        id=ao_id,
        status="uploaded",
        input_path=str(input_path),
        total_documents=len(files),
        total_size_bytes=total_size
    )
```

**Réponse API**:
```json
{
  "data": {
    "id": "ao_6b951650-3a51-44c9-8ecc-7ab562217c56",
    "files": ["RC.pdf", "CPS.pdf"],
    "total_size": 2458960,
    "status": "uploaded"
  },
  "error": null
}
```

---

### **Étape 2 : Traitement OCR + LLM (Backend CLI)**

#### Mode Watch (src/cli/main.py)
```python
# Le CLI Python surveille 2 dossiers:
# 1. data/input/ao_* → Pour OCR des PDFs
# 2. data/output/ → Pour parsing des JSON générés

# Processus OCR
1. Détecte nouveau dossier dans data/input/ao_{uuid}/
2. Lance OCR sur chaque PDF (Gemini Vision API)
3. Combine tous les textes OCR
4. Envoie au LLM (Claude) avec le prompt de src/services/analysis/prompts.py
5. Génère JSON structuré
6. Sauvegarde dans data/output/ao_{uuid}.json
```

#### Structure JSON Généré
```json
{
  "informations_generales": {
    "client": "CNSS",
    "numero_ao": "AO-20250105-CF94",
    "objet": "Audit et accompagnement...",
    "type_ao": "Marché de services",
    "budget_previsionnel": "250.000,00 DH",
    "dates": {
      "remise_plis": {"date": "2025-11-14", "heure": null},
      "ouverture_plis": {"date": "2025-11-14", "heure": "10:00:00"}
    }
  },
  "conditions_financieres": {
    "cautionnement_provisoire": {
      "exige": true,
      "montant": "62.000,00"
    }
  },
  "enveloppe_1": {
    "dossier_administratif": {
      "documents_requis": [...]
    }
  },
  "enveloppe_2": {...},
  "enveloppe_3": {...}
}
```

---

### **Étape 3 : Parsing JSON → Database**

#### Watchdog Backend (backend/app/services/watchdog_service.py)
```python
# Démarre automatiquement au lancement du backend
# Surveille: backend/input/ (ou settings.input_dir)

# Quand nouveau JSON détecté:
async def on_file_detected(json_path):
    await ParserService.parse_and_validate_json(db, json_path)
```

#### ParserService (backend/app/services/parser_service.py)
```python
async def parse_and_validate_json(db: AsyncSession, json_path: Path):
    """
    1. Extrait ao_id du nom de fichier (ex: ao_6b951650.json)
    2. Lit le JSON brut
    3. Valide avec Pydantic (ExtractionOCRSchema)
    4. Sauvegarde dans table extraction_ocr:
       - raw_json (JSON complet)
       - validation_errors (si erreurs)
    5. Sauvegarde dans table donnees_metier:
       - json_data (JSON validé)
       - numero_ao, client, date_limite, etc.
    6. Met à jour AppelOffre.status → "completed"
    """
```

#### Schéma Base de Données
```
appels_offres
├── id (UUID)
├── status (uploaded → processing → completed)
├── ao_number (NULL initialement, rempli après parsing)
├── input_path
├── created_at
└── updated_at

extraction_ocr
├── id
├── appel_offre_id (FK)
├── raw_json (JSONB) ← Tout le JSON
├── validation_errors
└── created_at

donnees_metier
├── id
├── appel_offre_id (FK)
├── json_data (JSONB) ← JSON validé
├── numero_ao
├── client
├── date_limite_depot
└── budget_estimatif
```

---

### **Étape 4 : Frontend Récupère les Données**

#### API Client Frontend (frontend/src/api/client.ts)

**1. Liste tous les AO**
```typescript
api.appelsOffres.getAll()
// → GET /api/appels-offres
```

**2. Récupère un AO par numéro**
```typescript
api.appelsOffres.getByNumero("AO-20250105-CF94")
// → GET /api/appels-offres/numero/AO-20250105-CF94
```

**3. Récupère un AO par ID**
```typescript
api.appelsOffres.getById("ao_6b951650-3a51-44c9-8ecc-7ab562217c56")
// → GET /api/appels-offres/ao_6b951650-3a51-44c9-8ecc-7ab562217c56
```

#### Backend Convertit les Données (backend/app/api/v1/appels_offres.py)

**Fonction de conversion** (ligne 135):
```python
def ao_to_frontend(ao: AppelOffre) -> dict:
    """
    Extrait les données depuis:
    - ao.extraction.raw_json (JSON OCR complet)
    - ao.donnees_metier.json_data (JSON validé)
    
    Retourne format frontend:
    """
    json_data = ao.extraction.raw_json if ao.extraction else None
    info = json_data.get('informations_generales', {})
    
    return {
        "id": ao.id,
        "title": info.get('objet') or f"AO-{ao.id[:8]}",
        "client": info.get('client'),
        "numero_ao": ao.ao_number,
        "numeroAo": ao.ao_number,  # Alias camelCase
        "dateLimiteDepot": info.get('dates', {}).get('remise_plis', {}).get('date'),
        "budget": info.get('budget_previsionnel'),
        "status": map_status_backend_to_frontend(ao.status),
        "jsonData": json_data,  # ← TOUT le JSON OCR ici
        "json_data": json_data,
        "notes": ao.error_message or "",
        "createdAt": ao.created_at.isoformat(),
        "updatedAt": ao.updated_at.isoformat()
    }
```

**Réponse API**:
```json
{
  "data": {
    "id": "ao_6b951650-3a51-44c9-8ecc-7ab562217c56",
    "title": "Audit et accompagnement...",
    "client": "CNSS",
    "numero_ao": "AO-20250105-CF94",
    "numeroAo": "AO-20250105-CF94",
    "dateLimiteDepot": "2025-11-14",
    "budget": "250.000,00 DH",
    "status": "brouillon",
    "jsonData": { /* TOUT LE JSON OCR */ },
    "createdAt": "2025-01-05T10:30:00Z",
    "updatedAt": "2025-01-05T10:35:00Z"
  },
  "error": null
}
```

---

### **Étape 5 : Affichage Frontend**

#### Page de Détails (frontend/src/pages/TenderDetailView.tsx)

```typescript
// 1. Charge l'AO
const { data } = await api.appelsOffres.getByNumero(aoNumero);

// 2. Extrait le JSON complet
const tenderData = data.json_data || data.jsonData;

// 3. Passe aux composants
<TenderHeader data={tenderData} />
<EnvelopesSection data={tenderData} />
<TeamSection data={tenderData} />
<FinancialSection data={tenderData} />
```

#### Composants utilisent les chemins corrects

**TenderHeader.tsx** (lignes 17-18):
```typescript
const info = data?.informations_generales;
const garanties = data?.conditions_financieres;

// Affiche:
<p>{info?.dates?.remise_plis?.date}</p>
<p>{info?.type_ao}</p>
<p>{info?.budget_previsionnel}</p>
<p>{garanties?.cautionnement_provisoire?.montant}</p>
```

**EnvelopesSection.tsx**:
```typescript
const env1 = data?.enveloppe_1;
const env2 = data?.enveloppe_2;
const env3 = data?.enveloppe_3;

// Affiche les documents requis
env1?.dossier_administratif?.documents_requis.map(doc => ...)
```

**TeamSection.tsx**:
```typescript
const equipe = data?.enveloppe_3?.equipe_projet;

equipe?.profils_exiges?.map(profil => (
  <div>
    <h3>{profil.profil}</h3>
    <p>Nombre: {profil.nombre}</p>
    <p>Formation: {profil.formation}</p>
  </div>
))
```

---

## 📊 Mapping Complet des Données

### Informations Générales
| JSON (Backend)                                    | Affichage (Frontend)           | Composant          |
|--------------------------------------------------|--------------------------------|--------------------|
| `informations_generales.client`                  | Titre / Client                 | TenderHeader       |
| `informations_generales.numero_ao`               | N° AO                          | TenderHeader       |
| `informations_generales.objet`                   | Objet du marché                | TenderHeader       |
| `informations_generales.type_ao`                 | Type                           | TenderHeader       |
| `informations_generales.budget_previsionnel`     | Budget                         | TenderHeader       |
| `informations_generales.dates.remise_plis.date`  | Date limite                    | TenderHeader       |
| `informations_generales.dates.ouverture_plis`    | Ouverture des plis             | DeadlinesSection   |

### Conditions Financières
| JSON (Backend)                                           | Affichage (Frontend)    | Composant         |
|---------------------------------------------------------|-------------------------|-------------------|
| `conditions_financieres.cautionnement_provisoire.montant` | Caution provisoire      | TenderHeader      |
| `conditions_financieres.cautionnement_provisoire.exige`   | exigence_descriptive caution        | FinancialSection  |
| `conditions_financieres.cautionnement_definitif`          | Caution définitive      | FinancialSection  |

### Enveloppes
| JSON (Backend)                                             | Affichage (Frontend)           | Composant         |
|-----------------------------------------------------------|--------------------------------|-------------------|
| `enveloppe_1.dossier_administratif.documents_requis`      | Documents administratifs       | EnvelopesSection  |
| `enveloppe_1.dossier_technique_qualification_env1`        | Dossier technique              | EnvelopesSection  |
| `enveloppe_2.offre_financiere.documents_requis`           | Documents financiers           | EnvelopesSection  |
| `enveloppe_3.offre_technique.documents_requis`            | Documents techniques           | EnvelopesSection  |
| `enveloppe_3.equipe_projet.profils_exiges`                | Profils requis                 | TeamSection       |

### Critères de Jugement
| JSON (Backend)                                  | Affichage (Frontend)    | Composant         |
|------------------------------------------------|-------------------------|-------------------|
| `criteres_jugement.evaluation_technique.criteres` | Critères techniques     | CriteriaSection   |
| `criteres_jugement.evaluation_financiere`         | Critères financiers     | CriteriaSection   |

---

## 🔧 Endpoints API Disponibles

### Appels d'Offres
```
GET    /api/appels-offres              → Liste tous
GET    /api/appels-offres/{id}         → Détails par ID
GET    /api/appels-offres/numero/{num} → Détails par numéro
POST   /api/appels-offres              → Créer (manuel)
PUT    /api/appels-offres/{id}         → Mettre à jour
DELETE /api/appels-offres/{id}         → Supprimer
PATCH  /api/appels-offres/{id}/status  → Changer statut
POST   /api/appels-offres/upload       → Upload PDFs
```

### Health Check
```
GET    /api/health                     → Status backend
GET    /api/appels-offres/health       → Status frontend
```

---

## 🎯 Statuts de Traitement

### Backend → Frontend (Mapping)
```python
# backend/app/api/v1/appels_offres.py (ligne 96)
mapping = {
    "uploaded": "brouillon",      # PDF uploadé, pas encore traité
    "processing": "en_preparation", # OCR/LLM en cours
    "completed": "gagne",         # Traitement réussi
    "failed": "perdu",            # Erreur de traitement
    "timeout": "abandonne"        # Timeout
}
```

### Cycle de vie complet
```
1. Upload PDF       → status = "uploaded"     → Frontend: "brouillon"
2. OCR détecte PDF  → status = "processing"   → Frontend: "en_preparation"
3. JSON parsé       → status = "completed"    → Frontend: "gagne"
```

---

## 🚨 Points d'Attention

### 1. **Chemins JSON Modifiés**
Le frontend a été corrigé pour utiliser les vrais chemins:
- ❌ `date_limite_depot` → ✅ `dates.remise_plis.date`
- ❌ `garanties_financieres` → ✅ `conditions_financieres`
- ❌ `budget_estimatif` → ✅ `budget_previsionnel`
- ❌ `enveloppe_2_offre_financiere` → ✅ `enveloppe_2`

### 2. **Données Nullables**
Le prompt LLM génère `null` pour les champs absents:
```json
{
  "budget_previsionnel": null,  // Pas de budget dans le doc
  "dates": {
    "remise_plis": {"date": null, "heure": null}  // Date non trouvée
  }
}
```

Frontend doit gérer:
```typescript
info?.budget_previsionnel || '-'  // Affiche "-" si null
```

### 3. **Format des Montants**
Les montants sont des **strings** avec format marocain:
```json
"montant": "62.000,00"  // String, pas number
```

Frontend affiche tel quel (pas de conversion).

---

## 📂 Fichiers Clés

### Backend
- `backend/app/api/v1/appels_offres.py` - Endpoints API
- `backend/app/services/parser_service.py` - Parsing JSON OCR
- `backend/app/services/watchdog_service.py` - Surveillance dossiers
- `backend/app/models/appel_offre.py` - Modèles DB
- `src/services/analysis/prompts.py` - Prompt LLM

### Frontend
- `frontend/src/api/client.ts` - Client API
- `frontend/src/pages/TenderDetailView.tsx` - Page détails
- `frontend/src/components/features/tenders/TenderHeader.tsx` - En-tête
- `frontend/src/components/features/documents/EnvelopesSection.tsx` - Enveloppes
- `frontend/src/components/features/tenders/TeamSection.tsx` - Équipe
- `frontend/src/components/features/documents/FinancialSection.tsx` - Financier

---

## 🔄 Flux Résumé (Schéma ASCII)

```
┌──────────────────────────────────────────────────────────────────────┐
│                          UPLOAD PDF                                  │
│  Frontend → POST /api/appels-offres/upload → Backend                │
│  Crée: backend/input/ao_{uuid}/RC.pdf, CPS.pdf                      │
│  DB: appels_offres (status="uploaded")                              │
└─────────────────────────┬────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      OCR + LLM (CLI Python)                          │
│  CLI surveille data/input/ao_{uuid}/                                │
│  1. OCR chaque PDF (Gemini Vision)                                  │
│  2. Combine textes → LLM (Claude) avec prompt                       │
│  3. Génère JSON structuré                                           │
│  4. Sauvegarde data/output/ao_{uuid}.json                           │
└─────────────────────────┬────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   PARSING JSON (Watchdog Backend)                    │
│  Watchdog détecte backend/input/ao_{uuid}.json (ou config path)     │
│  ParserService:                                                      │
│  1. Lit JSON brut                                                   │
│  2. Valide avec Pydantic                                            │
│  3. Sauvegarde extraction_ocr.raw_json (JSONB)                      │
│  4. Sauvegarde donnees_metier.json_data (JSONB)                     │
│  5. Met à jour appels_offres.status = "completed"                   │
│  DB: 3 tables liées (appels_offres, extraction_ocr, donnees_metier) │
└─────────────────────────┬────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    FRONTEND RÉCUPÈRE DONNÉES                         │
│  GET /api/appels-offres/numero/{num}                                │
│  Backend: ao_to_frontend() extrait:                                 │
│  - extraction.raw_json → jsonData (TOUT le JSON OCR)                │
│  - donnees_metier → numero_ao, client, etc.                         │
│  Frontend: TenderDetailView charge et affiche                       │
└─────────────────────────┬────────────────────────────────────────────┘
                          │
                          ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     AFFICHAGE COMPOSANTS                             │
│  TenderHeader:     dates.remise_plis.date, type_ao, budget_prev.    │
│  EnvelopesSection: enveloppe_1/2/3 → documents_requis               │
│  TeamSection:      enveloppe_3.equipe_projet.profils_exiges         │
│  FinancialSection: conditions_financieres.cautionnement_*           │
│  CriteriaSection:  criteres_jugement.evaluation_*                   │
└──────────────────────────────────────────────────────────────────────┘
```

---

## ✅ Vérifications Importantes

### Le JSON est-il bien chargé ?
```typescript
console.log('JSON Data:', tenderData);
console.log('Infos:', tenderData?.informations_generales);
```

### Les chemins sont-ils corrects ?
```typescript
// ❌ ANCIEN (faux)
data?.date_limite_depot

// ✅ NOUVEAU (correct)
data?.informations_generales?.dates?.remise_plis?.date
```

### Le backend renvoie-t-il le JSON complet ?
```bash
curl http://localhost:8000/api/appels-offres/numero/AO-20250105-CF94
```
Vérifier que `jsonData` contient bien tout le JSON OCR.

---

**Créé le**: 5 janvier 2026  
**Dernière mise à jour**: Après correction frontend (TenderHeader, EnvelopesSection, etc.)
