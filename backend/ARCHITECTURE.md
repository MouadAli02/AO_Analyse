# Architecture Backend - Système AO

## 📐 Vue d'ensemble

Backend FastAPI moderne et scalable pour la gestion d'appels d'offres avec extraction automatique de données. L'architecture suit les principes de Clean Architecture et Domain-Driven Design.

## 🏗️ Architecture en couches

```
┌────────────────────────────────────────────────────────────┐
│                      API Layer (FastAPI)                    │
│  ┌──────────┐  ┌───────────┐  ┌──────────┐  ┌──────────┐ │
│  │Appels    │  │Documents  │  │Health    │  │  Other   │ │
│  │d'Offres  │  │           │  │Check     │  │Endpoints │ │
│  └──────────┘  └───────────┘  └──────────┘  └──────────┘ │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                   Service Layer                             │
│  ┌──────────┐  ┌───────────┐  ┌──────────┐  ┌──────────┐ │
│  │AO        │  │Upload     │  │Parser    │  │Validation│ │
│  │Service   │  │Service    │  │Service   │  │Service   │ │
│  └──────────┘  └───────────┘  └──────────┘  └──────────┘ │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                 Data Access Layer                           │
│  ┌──────────┐  ┌───────────┐  ┌──────────┐                │
│  │SQLAlchemy│  │PostgreSQL │  │Filesystem│                │
│  │Models    │  │Database   │  │Storage   │                │
│  └──────────┘  └───────────┘  └──────────┘                │
└─────────────────────────────────────────────────────────────┘
```

## 🔄 Flux de données détaillé

### 1. Upload de documents

```
Client (Frontend)
    │
    │ POST /api/appels-offres/upload
    │ - files: [PDF1, PDF2, ...]
    │ - publication_date (optional)
    │ - publication_heure (optional)
    ▼
API Router (appels_offres.py)
    │
    │ Validation des fichiers
    │ - Extension (.pdf)
    │ - Taille (< 50MB)
    │ - Nombre (< 10)
    ▼
UploadService
    │
    │ Génération UUID pour AO
    │ Création dossier: data/input/ao_{UUID}/
    │ Copie des fichiers
    ▼
AOService.create()
    │
    │ INSERT dans PostgreSQL
    │ - status: "uploaded"
    │ - business_status: "brouillon"
    │ - input_path
    │ - total_documents
    │ - total_size_bytes
    ▼
Database (AppelOffre)
    │
    │ COMMIT transaction
    ▼
Response au client
    {
      "id": "uuid",
      "status": "uploaded",
      ...
    }
```

### 2. Traitement OCR/IA (Agent externe)

```
Agent Watcher (externe)
    │
    │ Détection nouveau dossier
    │ data/input/ao_{UUID}/
    ▼
Traitement OCR
    │
    │ Extraction texte
    │ Analyse structure
    │ Classification documents
    ▼
Traitement IA (LLM)
    │
    │ Extraction données métier
    │ Validation cohérence
    │ Structuration JSON
    ▼
Sauvegarde résultat
    data/ocr/ao_{UUID}/extraction.json
```

### 3. Parsing et validation

```
ParserService.parse_ao()
    │
    │ Lecture extraction.json
    ▼
Validation Pydantic
    │
    │ ExtractionOCRSchema
    │ - Vérification structure
    │ - Validation types
    │ - Contraintes métier
    ▼
ExtractionOCR (DB)
    │
    │ INSERT/UPDATE
    │ - raw_json (JSONB)
    │ - validation_errors
    │ - processed_at
    ▼
AppelOffre.status
    │
    │ UPDATE status
    │ - "processing" → "completed"
    ▼
COMMIT transaction
```

### 4. Édition inline

```
Frontend
    │
    │ PATCH /api/appels-offres/{id}/json-data
    │ {
    │   "path": "informations_generales.dates.ouverture_plis.date",
    │   "value": "2026-01-27"
    │ }
    ▼
API Router
    │
    │ Récupération AO
    │ Validation path et value
    ▼
Mise à jour JSON
    │
    │ Navigation dans le JSON
    │ path = "informations_generales.dates.ouverture_plis.date"
    │ Mise à jour de la valeur
    ▼
ExtractionOCR.raw_json
    │
    │ UPDATE JSONB column
    │ UPDATE AppelOffre.updated_at
    ▼
COMMIT et response
```

## 🗃️ Modèles de données

### AppelOffre (Table principale)

```python
class AppelOffre(Base):
    __tablename__ = "appels_offres"
    
    # Identifiants
    id: str                      # UUID primary key
    ao_number: str               # Numéro AO unique (auto-généré)
    
    # Statuts
    status: str                  # Technical status (uploaded, processing, completed, failed)
    business_status: str         # Business status (brouillon, en_preparation, soumis, etc.)
    
    # Filesystem
    input_path: str              # Chemin vers data/input/ao_{UUID}/
    
    # Métadonnées
    total_documents: int
    total_size_bytes: int
    error_message: str | None
    
    # Timestamps
    created_at: datetime
    updated_at: datetime
    
    # Relations
    extraction: ExtractionOCR    # One-to-One
    donnees_metier: DonneesMetier # One-to-One
```

### ExtractionOCR (Données extraites)

```python
class ExtractionOCR(Base):
    __tablename__ = "extractions_ocr"
    
    id: int                      # Auto-increment
    appel_offre_id: str         # FK vers AppelOffre
    
    # Données JSON
    raw_json: dict              # JSONB - Données complètes extraites
    validation_errors: dict     # JSONB - Erreurs de validation
    
    # Métadonnées
    ocr_version: str | None
    llm_model: str | None
    confidence_score: float | None
    
    # Timestamps
    processed_at: datetime
    
    # Relations
    appel_offre: AppelOffre
```

### DonneesMetier (Données structurées)

```python
class DonneesMetier(Base):
    __tablename__ = "donnees_metier"
    
    id: int
    appel_offre_id: str
    
    # Champs structurés (indexés)
    client: str | None
    objet: str | None
    date_publication: date | None
    date_remise_plis: date | None
    date_ouverture_plis: date | None
    
    # Budget
    budget_acquisition: str | None
    budget_maintenance: str | None
    
    # Cautionnements
    cautionnement_provisoire: float | None
    cautionnement_definitif_pct: float | None
    
    # Données complexes (JSONB)
    json_data: dict             # Structure complète
    
    # Timestamps
    created_at: datetime
    updated_at: datetime
    
    # Relations
    appel_offre: AppelOffre
```

## 🔌 API Endpoints

### Structure des endpoints

```
/api/
  ├── appels-offres/
  │   ├── GET    /                  # Liste tous les AO
  │   ├── POST   /upload             # Upload documents
  │   ├── GET    /{ao_id}            # Récupère un AO
  │   ├── GET    /numero/{numero}    # Récupère par numéro
  │   ├── PUT    /{ao_id}            # Mise à jour complète
  │   ├── PATCH  /{ao_id}/json-data  # Mise à jour partielle JSON
  │   ├── PATCH  /{ao_id}/status     # Mise à jour statut
  │   ├── DELETE /{ao_id}            # Suppression
  │   └── GET    /{ao_id}/original-documents/
  │
  ├── documents/
  │   ├── POST   /{ao_id}/upload     # Upload document requis
  │   └── DELETE /{ao_id}/file       # Suppression document
  │
  └── health                         # Health check
```

### Format de réponse standard

```json
{
  "data": {
    // ... données demandées
  },
  "error": null
}
```

En cas d'erreur:

```json
{
  "data": null,
  "error": {
    "code": "ERROR_CODE",
    "message": "Description de l'erreur"
  }
}
```

## 🔐 Sécurité

### Validation des fichiers

```python
# Taille maximum
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB

# Extensions autorisées
ALLOWED_EXTENSIONS = [".pdf"]

# Validation MIME type
import magic
mime = magic.from_buffer(file_content, mime=True)
assert mime == "application/pdf"
```

### Validation des données

```python
# Tous les inputs API validés par Pydantic
class JsonDataUpdate(BaseModel):
    path: str  # Ex: "informations_generales.dates.ouverture_plis.date"
    value: Any
    
    @validator('path')
    def validate_path(cls, v):
        # Empêcher l'injection
        if '..' in v or '/' in v:
            raise ValueError("Invalid path")
        return v
```

### CORS

```python
# Origine autorisées (frontend)
CORS_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://app.example.com"
]
```

## 📊 Base de données

### PostgreSQL avec JSONB

Utilisation extensive de JSONB pour flexibilité:

```sql
-- Index GIN pour recherche rapide dans JSONB
CREATE INDEX idx_extraction_raw_json ON extractions_ocr USING GIN (raw_json);

-- Exemple de requête JSONB
SELECT * FROM extractions_ocr
WHERE raw_json @> '{"informations_generales": {"client": "ONCF"}}';

-- Extraction de valeur JSON
SELECT raw_json->'informations_generales'->>'client' as client
FROM extractions_ocr;
```

### Migrations Alembic

```bash
# Créer une migration
alembic revision --autogenerate -m "Description"

# Appliquer les migrations
alembic upgrade head

# Rollback
alembic downgrade -1
```

## 🧪 Testing

### Structure des tests

```
tests/
├── conftest.py              # Fixtures pytest
├── test_api/
│   ├── test_ao_endpoints.py
│   └── test_documents.py
├── test_services/
│   ├── test_ao_service.py
│   ├── test_parser_service.py
│   └── test_upload_service.py
└── test_integration/
    └── test_full_flow.py
```

### Fixtures pytest

```python
@pytest.fixture
async def db_session():
    """Session DB pour tests."""
    async with async_session() as session:
        yield session
        await session.rollback()

@pytest.fixture
async def test_ao(db_session):
    """AO de test."""
    ao = AppelOffre(
        id=str(uuid4()),
        status="uploaded",
        business_status="brouillon"
    )
    db_session.add(ao)
    await db_session.commit()
    return ao
```

## 🚀 Performance

### Optimisations appliquées

1. **Requêtes DB optimisées**
   - Eager loading avec `selectinload()`
   - Index sur colonnes fréquemment recherchées
   - Connection pooling

2. **Caching**
   - Pas de cache applicatif (données temps réel)
   - Cache navigateur via headers HTTP

3. **Async partout**
   - FastAPI async
   - SQLAlchemy async
   - I/O filesystem async

## 📈 Monitoring

### Logging structuré

```python
import logging
import json

logger.info(
    "AO created",
    extra={
        "ao_id": ao.id,
        "action": "create",
        "duration_ms": 123,
        "user_ip": request.client.host
    }
)
```

### Health checks

```python
@router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "version": settings.app_version,
        "database": await check_db_connection(),
        "filesystem": await check_filesystem()
    }
```

## 🔄 Évolutions futures

1. **Authentification**
   - JWT tokens
   - OAuth2 / OIDC
   - Gestion des rôles

2. **WebSockets**
   - Notifications temps réel
   - Progression traitement OCR

3. **Cache Redis**
   - Cache résultats recherche
   - Session utilisateur

4. **Elasticsearch**
   - Recherche full-text
   - Agrégations complexes

5. **Surveillance Filesystem**
   - Watchdog Service
   - Détection temps réel des fichiers JSON
   - Parsing automatique en base de données
