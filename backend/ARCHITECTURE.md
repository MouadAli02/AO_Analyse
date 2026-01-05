# Architecture Technique Backend - Système AO

## 📐 Vue d'ensemble

Ce backend FastAPI s'intègre avec le watcher OCR-IA existant via le **filesystem** comme bus de communication. Aucune modification du watcher n'est nécessaire.

## 🏗️ Architecture en couches

### 1. **Couche API (FastAPI)**
- **Endpoints REST** pour upload, consultation, statut
- **Validation stricte** avec Pydantic v2
- **Rate limiting** (100 req/min)
- **CORS** configuré
- **Exception handlers** centralisés
- **Documentation** auto-générée (Swagger/ReDoc)

### 2. **Couche Services (Business Logic)**

#### **AOService**
- Gestion CRUD des Appels d'Offres
- Mises à jour statut avec transitions validées
- Calcul métriques (durée traitement, etc.)
- Audit logging automatique

#### **UploadService**
- Validation fichiers (taille, type MIME, extension)
- Calcul checksum SHA256 (détection doublons)
- Détection automatique type document (RC, CPS, Avis)
- Sauvegarde organisée dans input/

#### **WatchdogService** 🔔
- **Détection temps réel** avec Watchdog (inotify)
- **Fallback polling** (Windows/NFS)
- **Stabilisation fichier** (évite race conditions)
- **Callback asynchrone** vers ParserService

#### **ParserService** 📖
- **Lecture JSON** avec retry et backoff exponentiel
- **Validation stricte** avec schéma Pydantic
- **Extraction données métier** structurées
- **Gestion erreurs** avec mode dégradé
- **Transaction DB** atomique avec rollback

### 3. **Couche Données (PostgreSQL)**

#### **Modèles SQLAlchemy 2.0 (Async)**

**AppelOffre** (table centrale)
- Métadonnées upload (qui, quand, IP)
- Chemins filesystem (input/output)
- Statuts et transitions
- Métriques de traitement
- Relations: documents, extraction, données métier, logs

**Document**
- Informations fichier (nom, taille, MIME)
- Checksum unique (SHA256)
- Classification automatique
- Relation many-to-one vers AO

**ExtractionOCR**
- JSON brut (JSONB) validé
- Erreurs de validation (JSONB)
- Métadonnées extraction (version OCR, modèle LLM)
- Relation one-to-one vers AO

**DonneesMetier**
- Champs structurés (client, dates, montants)
- JSONB pour structures complexes (enveloppes, documents requis)
- Index optimisés (date_remise_plis, client)
- Relation one-to-one vers AO

**AuditLog**
- Historique complet des actions
- Contexte utilisateur (IP, user agent)
- Erreurs et stack traces
- Métriques de durée

## 🔄 Flux de données détaillé

### Phase 1: Upload (Client → Backend)

```
1. POST /api/v1/ao + files[]
   ↓
2. UploadService.validate_file()
   - Vérifier extension (.pdf)
   - Vérifier taille (< 50MB)
   ↓
3. AOService.create_ao()
   - Créer enregistrement DB (status: uploaded)
   - Générer UUID
   ↓
4. Créer dossier: input/ao_<UUID>/
   ↓
5. Pour chaque fichier:
   - Sauvegarder dans input/ao_<UUID>/
   - Calculer SHA256
   - Valider MIME type (magic)
   - Détecter type document
   - Créer enregistrement Document
   ↓
6. Mettre à jour AO:
   - status → "processing"
   - total_documents, total_size_bytes
   ↓
7. AuditLog: "ao.created", "documents.uploaded"
   ↓
8. Réponse 201 Created + ao object
```

### Phase 2: Traitement (Watcher autonome)

```
⏰ Watcher détecte input/ao_<UUID>/
   ↓
📄 Extraction OCR (PaddleOCR/EasyOCR)
   ↓
🤖 Analyse IA (LLM via OpenRouter/Gemini)
   ↓
💾 Génération: output/ao_<UUID>.json
   ↓
⏱️ Durée: 30 secondes à 5 minutes
```

**Note:** Le backend ne communique PAS avec le watcher. Communication uniquement via filesystem.

### Phase 3: Détection (Watchdog → Backend)

```
📂 Watchdog surveille: output/
   ↓
🔔 Event: FileCreatedEvent("ao_<UUID>.json")
   ↓
⏳ Attente stabilisation (2 secondes)
   - Vérifier taille fichier stable
   - Vérifier pas en cours d'écriture
   ↓
✅ Fichier stable détecté
   ↓
🚀 Trigger: ParserService.parse_and_validate_json()
```

### Phase 4: Parsing & Validation (Backend)

```
1. Extraire ao_id depuis filename
   ao_<UUID>.json → UUID
   ↓
2. Lire JSON (avec retry 3x)
   - Encoding UTF-8
   - Try/except JSONDecodeError
   ↓
3. Validation Pydantic stricte
   - ExtractionOCRSchema
   - 181 lignes de schéma
   - Validation champs obligatoires, types, formats
   ↓
4. ✅ SI VALIDE:
   - Sauvegarder ExtractionOCR (JSON brut)
   - Extraire données métier
   - Créer DonneesMetier (champs structurés)
   - Status → "completed"
   - AuditLog: "json.parsed"
   
   ⚠️ SI INVALIDE (validation errors):
   - Sauvegarder ExtractionOCR avec validation_errors
   - Status → "completed" (mode dégradé)
   - Log warnings
   
   ❌ SI ERREUR PARSING:
   - Rollback transaction
   - Status → "failed"
   - Sauvegarder error_message, error_type
   - AuditLog: "json.parsing_failed"
   ↓
5. Commit transaction
```

### Phase 5: Consultation (Client ← Backend)

```
GET /api/v1/ao/{id}
→ Détails AO complet

GET /api/v1/ao/{id}/status  
→ Statut + métriques traitement

GET /api/v1/ao/{id}/extraction
→ JSON OCR brut + validation errors

GET /api/v1/ao/{id}/metier
→ Données métier structurées

GET /api/v1/ao
→ Liste paginée avec filtres
```

## 🔒 Gestion des erreurs

### Niveaux de robustesse

#### 1. **Validation upload**
- Extension fichier → 400 Bad Request
- Taille fichier → 413 Request Entity Too Large
- Type MIME → 400 Bad Request
- Nombre fichiers → 400 Bad Request

#### 2. **Race conditions filesystem**
- Attente stabilisation fichier (2s)
- Vérification taille stable (2 checks consécutifs)
- Retry lecture JSON (3 tentatives, backoff exponentiel)

#### 3. **Validation JSON**
- Erreurs Pydantic → Mode dégradé (sauvegarde avec warnings)
- JSON invalide → Retry avec backoff
- JSON corrompu → Status "failed" + log détaillé

#### 4. **Base de données**
- Transaction atomique → Rollback automatique
- Retry avec backoff (3 tentatives)
- Timeout queries (30s)
- Pool connexions (20 connexions, max overflow 10)

#### 5. **Timeouts**
- Traitement max: 10 minutes
- Parsing timeout: 5 minutes
- DB query timeout: 30 secondes
- HTTP client timeout: 10 secondes

## 📊 Schéma de données (PostgreSQL)

### Relations

```
AppelOffre (1)
  ├─ (n) Document
  ├─ (1) ExtractionOCR
  ├─ (1) DonneesMetier
  └─ (n) AuditLog
```

### Index stratégiques

```sql
-- Recherche rapide par statut
CREATE INDEX idx_ao_status ON appel_offres(status);

-- Tri chronologique
CREATE INDEX idx_ao_created ON appel_offres(created_at DESC);

-- Recherche par numéro AO
CREATE INDEX idx_ao_number ON appel_offres(ao_number);

-- Documents par AO
CREATE INDEX idx_doc_ao ON documents(appel_offre_id);

-- Checksum unique (dédoublonnage)
CREATE UNIQUE INDEX idx_doc_checksum ON documents(checksum_sha256);

-- Audit trail
CREATE INDEX idx_audit_ao_action ON audit_logs(appel_offre_id, action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- Recherche métier
CREATE INDEX idx_metier_date_remise ON donnees_metier(date_remise_plis);
CREATE INDEX idx_metier_client ON donnees_metier(client);
```

### Types JSONB

**ExtractionOCR.raw_json** (stockage complet):
```json
{
  "informations_generales": {...},
  "conditions_financieres": {...},
  "visite_lieux": {...},
  "enveloppe_1": {...},
  "enveloppe_2": {...},
  "enveloppe_3": {...},
  "delais": {...},
  "criteres_jugement": {...},
  "clauses_eliminatoires": [...]
}
```

**DonneesMetier.enveloppes** (structure complexe):
```json
{
  "enveloppe_1": {
    "dossier_administratif": {
      "documents_requis": [...]
    },
    "dossier_technique_qualification_env1": {
      "documents_requis": [...]
    }
  }
}
```

## 🎯 Patterns de conception

### 1. **Repository Pattern**
- Services agissent comme repositories
- Séparation logique métier / accès données
- Testabilité (mocking facile)

### 2. **Dependency Injection**
- `Depends(get_db)` pour sessions DB
- Configuration via Settings singleton
- Services injectables

### 3. **Observer Pattern**
- Watchdog observe filesystem
- Callbacks asynchrones
- Découplage watcher ↔ backend

### 4. **Strategy Pattern**
- Watchdog vs Polling (fallback)
- PaddleOCR vs EasyOCR
- OpenRouter vs Gemini

### 5. **Circuit Breaker**
- Retry avec backoff exponentiel
- Max attempts configurables
- Timeout protections

## 🚀 Performance

### Optimisations

1. **DB Connection Pooling**
   - Pool size: 20
   - Max overflow: 10
   - Pre-ping enabled

2. **Async partout**
   - AsyncSession SQLAlchemy
   - Async file I/O (aiofiles)
   - Async HTTP client (httpx)

3. **Index DB**
   - Index sur colonnes fréquemment requêtées
   - Index composés pour requêtes complexes

4. **JSONB**
   - Stockage efficace données semi-structurées
   - Requêtes SQL sur champs JSON
   - Index GIN possibles

5. **Rate Limiting**
   - Protection DoS
   - 100 req/min par IP

### Métriques cibles

- Upload 10MB: < 2s
- Détection fichier: < 5s après écriture
- Parsing JSON: < 1s
- Insertion DB: < 500ms
- Réponse API: < 200ms (hors upload)

## 🔐 Sécurité

1. **Validation stricte fichiers**
   - Magic bytes (libmagic)
   - Extension whitelist
   - Taille max enforced

2. **SQL Injection**
   - SQLAlchemy ORM (prepared statements)
   - Pas de raw SQL

3. **Path Traversal**
   - Validation chemins
   - Sandboxing dans input/output/

4. **CORS**
   - Origins whitelist configurable

5. **Rate Limiting**
   - Par IP
   - Configurable

6. **Logs audit**
   - Traçabilité complète
   - IP, user agent enregistrés

## 📈 Monitoring

### Logs structurés (structlog)

```json
{
  "timestamp": "2026-01-02T10:30:45.123Z",
  "level": "INFO",
  "logger": "app.services.parser_service",
  "ao_id": "123e4567-...",
  "action": "json.parsed",
  "duration_ms": 450,
  "details": {...}
}
```

### Health Checks

- `/health` - Global
- `/health/db` - PostgreSQL
- `/health/filesystem` - input/output access
- `/health/watchdog` - Service actif

### Métriques (optionnel)

- Prometheus endpoint: `:9090/metrics`
- Grafana dashboards
- Alerting sur timeouts/failures

## 🧪 Tests

### Structure

```
tests/
├── test_api/
│   ├── test_ao_endpoints.py
│   ├── test_health_endpoints.py
│   └── test_upload.py
├── test_services/
│   ├── test_ao_service.py
│   ├── test_upload_service.py
│   ├── test_parser_service.py
│   └── test_watchdog_service.py
├── test_integration/
│   ├── test_full_cycle.py
│   └── test_watchdog_integration.py
└── conftest.py
```

### Fixtures

```python
@pytest.fixture
async def db_session():
    """Session DB test."""
    ...

@pytest.fixture
def mock_json_file(tmp_path):
    """Fichier JSON mock."""
    ...

@pytest.fixture
async def uploaded_ao(db_session):
    """AO avec documents."""
    ...
```

## 📦 Déploiement

### Docker Compose

```
backend (FastAPI) ──┐
                    ├─── ao_network
postgres (DB)    ───┤
                    │
adminer (UI)     ───┘

Volumes:
- postgres_data (persistent)
- ../data (partagé avec watcher)
- ./logs (persistent)
```

### Variables d'environnement

Toutes configurables via `.env`:
- `DATABASE_URL`
- `INPUT_DIR`, `OUTPUT_DIR`
- `WATCHDOG_ENABLED`
- `MAX_FILE_SIZE`, `MAX_FILES_PER_AO`
- `LOG_LEVEL`, `LOG_FORMAT`

### Migrations DB

```bash
# Générer migration
alembic revision --autogenerate -m "Description"

# Appliquer
alembic upgrade head

# Rollback
alembic downgrade -1
```

## 🎓 Principes respectés

✅ **SOLID**
- Single Responsibility (un service = une responsabilité)
- Open/Closed (extensible via héritage)
- Liskov Substitution (interfaces cohérentes)
- Interface Segregation (APIs ciblées)
- Dependency Inversion (injection de dépendances)

✅ **DRY** - Pas de code dupliqué

✅ **KISS** - Simple et compréhensible

✅ **YAGNI** - Fonctionnalités nécessaires uniquement

✅ **Separation of Concerns** - Couches découplées

✅ **Fail Fast** - Validation early, erreurs explicites

✅ **Defensive Programming** - Validation à tous les niveaux

## 🔗 Intégration avec watcher

### Communication unidirectionnelle

```
Backend → Filesystem (input/) → Watcher
                                   ↓
Backend ← Filesystem (output/) ← Watcher
```

### Contraintes respectées

- ❌ Aucune modification watcher
- ❌ Aucune API exposée par watcher
- ❌ Aucun messaging (RabbitMQ, Kafka)
- ❌ Aucun cache (Redis)
- ✅ Communication filesystem uniquement
- ✅ Détection automatique temps réel
- ✅ Gestion robuste des erreurs

### Points de contact

1. **Backend écrit → input/**
2. **Watcher lit → input/**
3. **Watcher écrit → output/**
4. **Backend lit → output/**

**C'est tout !** Simple, robuste, sans dépendances externes.
