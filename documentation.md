# 📚 Documentation Technique - Agent OCR AI

## Table des matières

1. [Vue d'ensemble](#1-vue-densemble)
2. [Architecture Détaillée](#2-architecture-détaillée)
3. [Backend API](#3-backend-api)
4. [Frontend React](#4-frontend-react)
5. [Agent OCR/IA](#5-agent-ocria)
6. [Base de Données](#6-base-de-données)
7. [Authentification & Sécurité](#7-authentification--sécurité)
8. [API Reference](#8-api-reference)
9. [Déploiement](#9-déploiement)
10. [Troubleshooting](#10-troubleshooting)
11. [Préparation & Déploiement Global](#11-préparation--déploiement-global)
12. [Liens vers les guides d’architecture, sécurité et clean code](#12-liens-vers-les-guides-darchitecture-sécurité-clean-code)

---

## 1. Vue d'ensemble

### 1.1 Objectif du Projet

Agent OCR AI est une plateforme de gestion des appels d'offres (AO) qui automatise :
- L'extraction de texte des documents PDF via OCR
- L'analyse et structuration des données via IA (LLM)
- La gestion du cycle de vie des appels d'offres
- Le suivi et la validation des documents requis

### 1.2 Stack Technologique

| Couche | Technologies |
|--------|--------------|
| **Frontend** | React 19, TypeScript, TailwindCSS 4, Vite |
| **Backend** | FastAPI, Python 3.11+, SQLAlchemy, Alembic |
| **Base de données** | PostgreSQL 14+ |
| **OCR** | PaddleOCR, EasyOCR (alternatif) |
| **IA/LLM** | OpenRouter API, Google Gemini |
| **Authentification** | Google OAuth2, JWT |

### 1.3 Composants Principaux

```
┌─────────────────────────────────────────────────────────────────┐
│                    Agent OCR AI - Composants                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │  Frontend   │  │  Backend    │  │     Agent OCR/IA        │ │
│  │  (React)    │  │  (FastAPI)  │  │     (Python)            │ │
│  │             │  │             │  │                         │ │
│  │ • Dashboard │  │ • REST API  │  │ • OCR Engine            │ │
│  │ • Auth UI   │  │ • Watchdog  │  │ • LLM Analysis          │ │
│  │ • Forms     │  │ • Auth      │  │ • File Processing       │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
│         │                │                    │                 │
│         └────────────────┼────────────────────┘                 │
│                          │                                      │
│                   ┌──────┴──────┐                               │
│                   │  PostgreSQL │                               │
│                   │  + Files    │                               │
│                   └─────────────┘                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Architecture Détaillée

### 2.1 Flux de Données Complet

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         FLUX DE TRAITEMENT D'UN AO                       │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. UPLOAD                                                               │
│  ────────                                                                │
│  Utilisateur ──▶ Frontend ──▶ POST /api/v1/appels-offres/upload         │
│                                      │                                   │
│                                      ▼                                   │
│                              ┌───────────────┐                           │
│                              │ Upload Service│                           │
│                              │ • Validation  │                           │
│                              │ • MIME check  │                           │
│                              │ • Size check  │                           │
│                              └───────┬───────┘                           │
│                                      │                                   │
│                                      ▼                                   │
│                     data/input/ao_{uuid}/document.pdf                    │
│                              +                                           │
│                     DB: AppelOffre (status: uploaded)                    │
│                                                                          │
│  2. TRAITEMENT OCR                                                       │
│  ─────────────────                                                       │
│                     ┌─────────────────┐                                  │
│                     │   Agent OCR     │                                  │
│                     │ • Watch input/  │                                  │
│                     │ • PaddleOCR     │                                  │
│                     │ • Parallélisé   │                                  │
│                     └────────┬────────┘                                  │
│                              │                                           │
│                              ▼                                           │
│                     data/ocr/ao_{uuid}/document.txt                      │
│                                                                          │
│  3. ANALYSE IA                                                           │
│  ─────────────                                                           │
│                     ┌─────────────────┐                                  │
│                     │  LLM Engine     │                                  │
│                     │ • Chunking      │                                  │
│                     │ • Prompts       │                                  │
│                     │ • JSON Extract  │                                  │
│                     └────────┬────────┘                                  │
│                              │                                           │
│                              ▼                                           │
│                     data/output/ao_{uuid}.json                           │
│                                                                          │
│  4. PARSING & STOCKAGE                                                   │
│  ─────────────────────                                                   │
│                     ┌─────────────────┐                                  │
│                     │ Watchdog Service│ (Backend)                        │
│                     │ • Detect JSON   │                                  │
│                     │ • Parse         │                                  │
│                     │ • Validate      │                                  │
│                     └────────┬────────┘                                  │
│                              │                                           │
│                              ▼                                           │
│                     DB: json_data, status: completed                     │
│                                                                          │
│  5. CONSULTATION                                                         │
│  ───────────────                                                         │
│  Frontend ──▶ GET /api/v1/appels-offres/{id} ──▶ Données structurées    │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Structure des Répertoires de Données

```
data/
├── input/                          # Documents uploadés
│   └── ao_{uuid}/
│       ├── document1.pdf
│       ├── document2.pdf
│       └── metadata.json           # Métadonnées upload
│
├── ocr/                            # Résultats OCR
│   └── ao_{uuid}/
│       ├── document1.txt           # Texte extrait
│       ├── document2.txt
│       └── ocr_metadata.json       # Stats OCR
│
├── output/                         # JSON analysés
│   └── ao_{uuid}.json              # Données structurées finales
│
├── archive/                        # PDFs traités (archivés)
│   └── ao_{uuid}/
│       ├── document1.pdf
│       └── document2.pdf
│
└── temp/                           # Fichiers temporaires
```

---

## 3. Backend API

### 3.1 Structure du Code

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py                     # Point d'entrée FastAPI
│   ├── config.py                   # Configuration (Pydantic Settings)
│   ├── database.py                 # Connexion DB async
│   │
│   ├── api/
│   │   └── v1/
│   │       ├── __init__.py
│   │       ├── ao.py               # CRUD Appels d'Offres
│   │       ├── appels_offres.py    # Upload + JSON data
│   │       ├── auth.py             # Google OAuth2
│   │       ├── admin.py            # Gestion utilisateurs
│   │       ├── documents.py        # Download/Preview
│   │       └── health.py           # Health checks
│   │
│   ├── core/
│   │   ├── dependencies.py         # Injection de dépendances
│   │   ├── exceptions.py           # Exceptions personnalisées
│   │   └── logging.py              # Configuration logs
│   │
│   ├── models/
│   │   ├── ao.py                   # Modèle AppelOffre
│   │   ├── user.py                 # Modèle User
│   │   ├── document.py             # Modèle Document
│   │   └── refresh_token.py        # Refresh tokens
│   │
│   ├── schemas/
│   │   ├── ao.py                   # Schémas AO (Pydantic)
│   │   ├── auth.py                 # Schémas Auth
│   │   └── document.py             # Schémas Document
│   │
│   └── services/
│       ├── ao_service.py           # Logique métier AO
│       ├── upload_service.py       # Gestion uploads
│       ├── parser_service.py       # Parsing JSON
│       ├── watchdog_service.py     # Surveillance fichiers
│       ├── jwt_service.py          # Gestion JWT
│       ├── token_service.py        # Tokens DB
│       └── google_oauth_service.py # OAuth Google
│
├── alembic/                        # Migrations DB
├── tests/                          # Tests
├── requirements.txt
└── .env
```

### 3.2 Configuration (config.py)

```python
from pydantic_settings import BaseSettings
from typing import List, Optional

class Settings(BaseSettings):
    # Application
    app_name: str = "AO Backend"
    app_version: str = "1.0.0"
    environment: str = "development"
    
    # API
    api_v1_prefix: str = "/api/v1"
    cors_origins: List[str] = ["http://localhost:3000"]
    
    # Database
    database_url: str
    database_pool_size: int = 20
    
    # Filesystem
    input_dir: str = "../data/input"
    output_dir: str = "../data/output"
    ocr_dir: str = "../data/ocr"
    archive_dir: str = "../data/archive"
    
    # Upload
    max_file_size: int = 52428800  # 50MB
    max_files_per_ao: int = 10
    allowed_extensions: List[str] = [".pdf"]
    
    # Watchdog
    watchdog_enabled: bool = True
    file_stability_delay: int = 2
    polling_interval: int = 30
    
    # Security
    secret_key: str
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    
    # Google OAuth
    google_client_id: str
    google_client_secret: str
    google_redirect_uri: str
    frontend_url: str = "http://localhost:3000"
    
    # Access Control
    allowed_domains: Optional[List[str]] = None
    allowed_emails: Optional[List[str]] = None
    
    class Config:
        env_file = ".env"
        case_sensitive = False

settings = Settings()
```

### 3.3 Modèle AppelOffre

```python
from sqlalchemy import Column, String, DateTime, Text, Enum, JSON
from sqlalchemy.dialects.postgresql import UUID
import uuid
from datetime import datetime

class AppelOffre(Base):
    __tablename__ = "appels_offres"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    # Identifiants
    reference = Column(String(100), nullable=True)
    objet = Column(Text, nullable=True)
    
    # Statuts
    status = Column(
        Enum('uploaded', 'processing', 'completed', 'error', 'archived', 
             name='ao_status'),
        default='uploaded'
    )
    business_status = Column(
        Enum('Nouveau', 'soumis', 'en_analyse', 'gagne', 'perdu',
             name='business_status'),
        default='Nouveau'
    )
    
    # Données extraites
    json_data = Column(JSON, nullable=True)  # Données structurées complètes
    
    # Métadonnées
    source_files = Column(JSON, default=list)  # Liste des fichiers sources
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    publication_date = Column(String(50), nullable=True)
```

### 3.4 Service Watchdog

Le Watchdog surveille le répertoire `data/output/` pour détecter les nouveaux fichiers JSON générés par l'agent OCR.

```python
class WatchdogService:
    def __init__(self, callback):
        self.callback = callback  # Fonction à appeler lors détection
        self.observer = None
        self.running = False
        
    def start(self, loop=None):
        """Démarre la surveillance du répertoire output."""
        self.loop = loop or asyncio.get_event_loop()
        self.observer = Observer()
        self.observer.schedule(
            JsonFileHandler(self._handle_file),
            path=settings.output_dir,
            recursive=False
        )
        self.observer.start()
        self.running = True
        
    def _handle_file(self, json_path: str):
        """Appelé quand un fichier JSON est détecté."""
        # Attendre stabilité du fichier
        time.sleep(settings.file_stability_delay)
        
        # Exécuter le callback de parsing
        asyncio.run_coroutine_threadsafe(
            self.callback(json_path),
            self.loop
        )
```

### 3.5 Service de Parsing

```python
class ParserService:
    @staticmethod
    async def parse_and_validate_json(db: AsyncSession, json_path: str):
        """Parse le JSON d'extraction et met à jour l'AO en base."""
        
        # Extraire l'ID de l'AO depuis le nom du fichier
        filename = Path(json_path).stem  # ao_uuid
        ao_id = filename.replace("ao_", "")
        
        # Charger le JSON
        with open(json_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        # Récupérer l'AO
        ao = await db.get(AppelOffre, ao_id)
        if not ao:
            raise AONotFoundException(ao_id)
        
        # Mettre à jour les données
        ao.json_data = data
        ao.status = 'completed'
        
        # Extraire les champs principaux
        if 'reference' in data:
            ao.reference = data['reference']
        if 'objet' in data:
            ao.objet = data['objet']
            
        await db.commit()
```

---

## 4. Frontend React

### 4.1 Structure du Code

```
aoo-gouvernance/
├── App.tsx                         # Composant racine + routing
├── index.tsx                       # Point d'entrée
├── types.ts                        # Types TypeScript
├── config.ts                       # Configuration API
│
├── components/
│   ├── AODashboard.tsx             # Dashboard Kanban
│   ├── AODetail.tsx                # Vue détaillée AO
│   ├── EnvelopeCard.tsx            # Carte enveloppe (Admin/Tech/Finance)
│   ├── LoginPage.tsx               # Page de connexion
│   ├── AdminUsersPage.tsx          # Gestion utilisateurs
│   ├── LotSelector.tsx             # Sélecteur de lots
│   ├── StatCard.tsx                # Carte statistique
│   └── ui/
│       └── Loading.tsx             # Composants UI
│
├── hooks/
│   └── useAO.ts                    # Hook custom données AO
│
├── services/
│   └── api.ts                      # Client API (fetch)
│
└── public/
```

### 4.2 Types Principaux (types.ts)

```typescript
// Type principal d'un Appel d'Offres
export interface AOData {
  id: string;
  reference?: string;
  objet?: string;
  status: 'uploaded' | 'processing' | 'completed' | 'error' | 'archived';
  business_status: 'Nouveau' | 'soumis' | 'en_analyse' | 'gagne' | 'perdu';
  
  // Données extraites
  acheteur?: Acheteur;
  informations_generales?: InformationsGenerales;
  lots?: Lot[];
  
  // Enveloppes (si pas de lots)
  enveloppe_1?: Enveloppe1;
  enveloppe_2?: Enveloppe2;
  enveloppe_3?: Enveloppe3;
  
  // Métadonnées
  source_files?: string[];
  created_at: string;
  updated_at: string;
}

// Document requis dans une enveloppe
export interface DocumentRequis {
  id?: string;
  nom: string;
  exigence_descriptive?: string;
  status: 'missing' | 'uploaded' | 'validated';
}

// Structure d'une enveloppe
export interface Enveloppe1 {
  dossier_administratif?: {
    documents_requis: DocumentRequis[];
  };
  dossier_technique_qualification_env1?: {
    description?: string;
    documents_requis: DocumentRequis[];
  };
}
```

### 4.3 Client API (api.ts)

```typescript
import { CONFIG } from '../config';

class ApiError extends Error {
  constructor(public message: string, public status?: number) {
    super(message);
  }
}

async function client<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('auth_token');
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const response = await fetch(`${CONFIG.API_BASE_URL}/${endpoint}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });
  
  // Gérer 401 (token expiré)
  if (response.status === 401) {
    localStorage.removeItem('auth_token');
    window.location.href = '/';
    throw new ApiError('Session expirée', 401);
  }
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(error.detail || 'Erreur API', response.status);
  }
  
  return response.json();
}

// Service AO
export const aoService = {
  getAll: () => client<AOData[]>('api/v1/appels-offres'),
  
  getById: (id: string) => client<AOData>(`api/v1/appels-offres/${id}`),
  
  upload: async (files: File[]) => {
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));
    
    return client<AOData>('api/v1/appels-offres/upload', {
      method: 'POST',
      body: formData,
      headers: {}, // Laisser le browser gérer Content-Type
    });
  },
  
  updateStatus: (id: string, status: string) =>
    client<AOData>(`api/v1/appels-offres/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ business_status: status }),
    }),
    
  updateJsonData: (id: string, jsonData: any) =>
    client<AOData>(`api/v1/appels-offres/${id}/json-data`, {
      method: 'PATCH',
      body: JSON.stringify(jsonData),
    }),
    
  delete: (id: string) =>
    client<void>(`api/v1/appels-offres/${id}`, { method: 'DELETE' }),
};
```

### 4.4 Hook useAO

```typescript
import { useState, useEffect, useCallback } from 'react';
import { AOData } from '../types';
import { aoService } from '../services/api';

export function useAO() {
  const [aos, setAos] = useState<AOData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const fetchAOs = useCallback(async () => {
    try {
      setLoading(true);
      const data = await aoService.getAll();
      setAos(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, []);
  
  useEffect(() => {
    fetchAOs();
  }, [fetchAOs]);
  
  const createAO = async (files: File[]) => {
    const newAO = await aoService.upload(files);
    setAos(prev => [...prev, newAO]);
    return newAO;
  };
  
  const updateAO = async (id: string, data: Partial<AOData>) => {
    const updated = await aoService.update(id, data);
    setAos(prev => prev.map(ao => ao.id === id ? updated : ao));
    return updated;
  };
  
  const deleteAO = async (id: string) => {
    await aoService.delete(id);
    setAos(prev => prev.filter(ao => ao.id !== id));
  };
  
  return {
    aos,
    loading,
    error,
    refresh: fetchAOs,
    createAO,
    updateAO,
    deleteAO,
  };
}
```

---

## 5. Agent OCR/IA

### 5.1 Structure du Code

```
src/
├── orchestrator/
│   └── ao_agent.py                 # Agent principal
│
├── services/
│   ├── ocr/
│   │   ├── engine.py               # Moteur PaddleOCR
│   │   ├── engine2_0.py            # Moteur EasyOCR
│   │   └── worker.py               # Worker parallélisé
│   │
│   └── analysis/
│       ├── engine.py               # OpenRouter LLM
│       ├── engine2_1.py            # Gemini LLM
│       ├── chunker.py              # Découpage texte
│       ├── prompts.py              # Templates prompts
│       └── json_cleaner.py         # Nettoyage JSON
│
├── config/
│   └── settings.py                 # Configuration
│
└── infrastructure/
    ├── filesystem.py               # Utilitaires fichiers
    └── logging.py                  # Configuration logs
```

### 5.2 Agent Principal (ao_agent.py)

```python
class AOAgent:
    def __init__(self):
        self.logger = setup_logger("AOAgent")
        
        # Choisir le moteur d'analyse selon config
        engine_type = os.getenv("ANALYSIS_ENGINE", "openrouter")
        if engine_type == "gemini":
            self.analysis_engine = GeminiAnalysisEngine()
        else:
            self.analysis_engine = OpenRouterAnalysisEngine()
            
        self.processed_projects = set()
    
    def run_project(self, project_dir: Path):
        """Traite un projet AO complet."""
        project_name = project_dir.name
        self.logger.info(f"Nouveau projet: {project_name}")
        
        # 1. Collecter les PDFs
        pdfs = list(project_dir.glob("*.pdf"))
        if not pdfs:
            self.logger.warning("Aucun PDF trouvé")
            return
        
        # 2. OCR parallélisé
        ocr_dir = OCR_DIR / project_name
        ensure_dir(ocr_dir)
        
        with ThreadPoolExecutor() as executor:
            results = executor.map(ocr_worker, map(str, pdfs))
        
        texts = []
        for pdf, text in zip(pdfs, results):
            txt_path = ocr_dir / f"{pdf.stem}.txt"
            save_text(txt_path, text)
            texts.append(text)
        
        # 3. Analyse IA
        try:
            result = self.analysis_engine.analyze(texts, logger=self.logger)
        except Exception as e:
            self.logger.error(f"Analyse échouée: {e}")
            return
        
        # 4. Sauvegarde JSON
        output_path = OUTPUT_DIR / f"{project_name}.json"
        save_json(output_path, result)
        
        # 5. Archivage des PDFs
        archive_dir = ARCHIVE_DIR / project_name
        ensure_dir(archive_dir)
        for pdf in pdfs:
            pdf.rename(archive_dir / pdf.name)
        
        self.logger.info(f"Projet terminé: {output_path}")
    
    def watch(self, interval: int = 30):
        """Mode surveillance continue."""
        self.logger.info(f"Surveillance: {INPUT_DIR}")
        
        while True:
            for project_dir in INPUT_DIR.iterdir():
                if not project_dir.is_dir():
                    continue
                if project_dir.name in self.processed_projects:
                    continue
                
                self.run_project(project_dir)
                self.processed_projects.add(project_dir.name)
            
            time.sleep(interval)
```

### 5.3 Moteur OCR (PaddleOCR)

```python
from paddleocr import PaddleOCR
from pdf2image import convert_from_path

class OCREngine:
    def __init__(self):
        self.ocr = PaddleOCR(use_angle_cls=True, lang='fr')
    
    def extract_text(self, pdf_path: str) -> str:
        """Extrait le texte d'un PDF via OCR."""
        
        # Convertir PDF en images
        images = convert_from_path(pdf_path, dpi=300)
        
        all_text = []
        for i, image in enumerate(images):
            # OCR sur chaque page
            result = self.ocr.ocr(np.array(image), cls=True)
            
            # Extraire le texte
            page_text = []
            for line in result[0]:
                text = line[1][0]  # Texte détecté
                page_text.append(text)
            
            all_text.append(f"--- Page {i+1} ---\n" + "\n".join(page_text))
        
        return "\n\n".join(all_text)
```

### 5.4 Moteur d'Analyse IA (OpenRouter)

```python
from openai import OpenAI

class AnalysisEngine:
    def __init__(self):
        self.client = OpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=os.getenv("OPENROUTER_API_KEY")
        )
        self.model = "anthropic/claude-3-sonnet"
    
    def analyze(self, texts: List[str], logger=None) -> dict:
        """Analyse les textes OCR et extrait les données structurées."""
        
        # Combiner tous les textes
        full_text = "\n\n".join(texts)
        
        # Découper si trop long
        chunks = self._chunk_text(full_text, max_tokens=100000)
        
        # Analyser chaque chunk
        results = []
        for i, chunk in enumerate(chunks):
            if logger:
                logger.info(f"Analyse chunk {i+1}/{len(chunks)}")
            
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"{USER_PROMPT}\n\n{chunk}"}
                ],
                temperature=0.1,
                max_tokens=4096
            )
            
            # Parser la réponse JSON
            content = response.choices[0].message.content
            result = self._extract_json(content)
            results.append(result)
        
        # Fusionner les résultats
        return self._merge_results(results)
    
    def _extract_json(self, content: str) -> dict:
        """Extrait le JSON de la réponse LLM."""
        # Chercher le bloc JSON
        match = re.search(r'```json\s*(.*?)\s*```', content, re.DOTALL)
        if match:
            return json.loads(match.group(1))
        
        # Essayer de parser directement
        return json.loads(content)
```

### 5.5 Prompts d'Extraction

```python
SYSTEM_PROMPT = """Tu es un expert en analyse d'appels d'offres publics marocains.
Tu dois extraire les informations clés et les structurer en JSON.
Sois précis et exhaustif."""

USER_PROMPT = """Analyse ce document d'appel d'offres et extrait les informations suivantes en JSON:

{
  "reference": "Référence/Numéro de l'AO",
  "objet": "Objet de l'appel d'offres",
  "acheteur": {
    "nom": "Nom de l'organisme",
    "adresse": "Adresse complète"
  },
  "informations_generales": {
    "type_marche": "Travaux/Fournitures/Services",
    "budget_estimatif": "Montant si mentionné",
    "delai_execution": "Durée prévue",
    "date_limite_depot": "Date et heure limite",
    "lieu_depot": "Adresse de dépôt"
  },
  "lots": [
    {
      "numero": 1,
      "designation": "Description du lot",
      "enveloppe_1": {
        "dossier_administratif": {
          "documents_requis": [
            {"nom": "Document", "exigence_descriptive": "Détails"}
          ]
        }
      },
      "enveloppe_2": { ... },
      "enveloppe_3": { ... }
    }
  ]
}

Document à analyser:
"""
```

---

## 6. Base de Données

### 6.1 Schéma de la Base

```sql
-- Table principale des Appels d'Offres
CREATE TABLE appels_offres (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference VARCHAR(100),
    objet TEXT,
    
    -- Statuts
    status VARCHAR(20) DEFAULT 'uploaded',
    business_status VARCHAR(20) DEFAULT 'Nouveau',
    
    -- Données JSON
    json_data JSONB,
    
    -- Fichiers sources
    source_files JSONB DEFAULT '[]',
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    publication_date VARCHAR(50),
    publication_heure VARCHAR(50)
);

-- Table des utilisateurs
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    picture TEXT,
    role VARCHAR(20) DEFAULT 'user',
    is_active BOOLEAN DEFAULT TRUE,
    is_approved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    last_login TIMESTAMP
);

-- Table des refresh tokens
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    revoked BOOLEAN DEFAULT FALSE
);

-- Index pour performances
CREATE INDEX idx_ao_status ON appels_offres(status);
CREATE INDEX idx_ao_business_status ON appels_offres(business_status);
CREATE INDEX idx_ao_created_at ON appels_offres(created_at DESC);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_google_id ON users(google_id);
```

### 6.2 Migrations Alembic

```bash
# Créer une nouvelle migration
alembic revision --autogenerate -m "description"

# Appliquer les migrations
alembic upgrade head

# Revenir en arrière
alembic downgrade -1

# Voir l'historique
alembic history
```

---

## 7. Authentification & Sécurité

### 7.1 Flux OAuth2 Google

```
┌─────────┐                ┌─────────┐                ┌─────────┐
│ Frontend│                │ Backend │                │ Google  │
└────┬────┘                └────┬────┘                └────┬────┘
     │                          │                          │
     │ 1. Clic "Login Google"   │                          │
     │─────────────────────────▶│                          │
     │                          │                          │
     │ 2. Redirect URL          │                          │
     │◀─────────────────────────│                          │
     │                          │                          │
     │ 3. Redirect to Google    │                          │
     │─────────────────────────────────────────────────────▶
     │                          │                          │
     │ 4. User authorizes       │                          │
     │◀─────────────────────────────────────────────────────
     │                          │                          │
     │ 5. Callback with code    │                          │
     │─────────────────────────▶│                          │
     │                          │ 6. Exchange code         │
     │                          │─────────────────────────▶│
     │                          │                          │
     │                          │ 7. Access token          │
     │                          │◀─────────────────────────│
     │                          │                          │
     │                          │ 8. Get user info         │
     │                          │─────────────────────────▶│
     │                          │                          │
     │                          │ 9. User info             │
     │                          │◀─────────────────────────│
     │                          │                          │
     │ 10. JWT + Redirect       │                          │
     │◀─────────────────────────│                          │
     │                          │                          │
```

### 7.2 Génération JWT

```python
from jose import jwt
from datetime import datetime, timedelta

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    to_encode.update({"exp": expire})
    
    return jwt.encode(
        to_encode,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm
    )

def verify_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm]
        )
        return payload
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Token invalide")
```

### 7.3 Middleware d'Authentification

```python
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer

security = HTTPBearer()

async def get_current_user(
    credentials = Depends(security),
    db: AsyncSession = Depends(get_db)
) -> User:
    token = credentials.credentials
    payload = verify_token(token)
    
    user_id = payload.get("sub")
    user = await db.get(User, user_id)
    
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur non trouvé")
    
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Compte désactivé")
    
    if not user.is_approved:
        raise HTTPException(status_code=403, detail="Compte en attente d'approbation")
    
    return user
```

### 7.4 Contrôle d'Accès

```python
# Whitelist par domaine
ALLOWED_DOMAINS = ["monentreprise.com", "partenaire.fr"]

# Whitelist par email
ALLOWED_EMAILS = ["admin@example.com", "vip@example.com"]

def check_access(email: str) -> bool:
    domain = email.split("@")[-1].lower()
    
    # Vérifier domaine
    if ALLOWED_DOMAINS and domain in ALLOWED_DOMAINS:
        return True
    
    # Vérifier email
    if ALLOWED_EMAILS and email.lower() in ALLOWED_EMAILS:
        return True
    
    return False
```

---

## 8. API Reference

### 8.1 Authentification

#### `GET /api/v1/auth/google/login`
Redirige vers Google OAuth.

#### `GET /api/v1/auth/google/callback`
Callback OAuth. Redirige vers frontend avec JWT.

**Query Parameters:**
- `code`: Code d'autorisation Google

#### `GET /api/v1/auth/me`
Retourne l'utilisateur connecté.

**Headers:**
- `Authorization: Bearer <token>`

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "picture": "https://...",
  "role": "user",
  "is_approved": true
}
```

---

### 8.2 Appels d'Offres

#### `GET /api/v1/appels-offres`
Liste tous les AO.

**Response:**
```json
[
  {
    "id": "uuid",
    "reference": "AO-2024-001",
    "objet": "Fourniture de matériel",
    "status": "completed",
    "business_status": "en_analyse",
    "created_at": "2024-01-15T10:00:00Z"
  }
]
```

#### `GET /api/v1/appels-offres/{id}`
Détail d'un AO avec données JSON.

#### `POST /api/v1/appels-offres/upload`
Upload de documents PDF.

**Request:**
- `Content-Type: multipart/form-data`
- `files`: Liste de fichiers PDF

**Response:**
```json
{
  "id": "uuid",
  "status": "uploaded",
  "source_files": ["document1.pdf", "document2.pdf"]
}
```

#### `PATCH /api/v1/appels-offres/{id}`
Mise à jour d'un AO.

**Body:**
```json
{
  "business_status": "soumis",
  "reference": "AO-2024-001-v2"
}
```

#### `PATCH /api/v1/appels-offres/{id}/json-data`
Mise à jour des données JSON.

**Body:**
```json
{
  "informations_generales": {
    "budget_estimatif": "500000 MAD"
  }
}
```

#### `DELETE /api/v1/appels-offres/{id}`
Suppression d'un AO.

---

### 8.3 Documents

#### `GET /api/v1/documents/{ao_id}`
Liste des documents d'un AO.

#### `GET /api/v1/documents/{ao_id}/download/{filename}`
Téléchargement d'un document.

#### `GET /api/v1/documents/{ao_id}/preview/{filename}`
Aperçu PDF (inline).

---

### 8.4 Administration

#### `GET /api/v1/admin/users`
Liste des utilisateurs (admin only).

#### `PATCH /api/v1/admin/users/{id}/approve`
Approuver un utilisateur.

#### `PATCH /api/v1/admin/users/{id}/role`
Changer le rôle d'un utilisateur.

**Body:**
```json
{
  "role": "admin"
}
```

#### `DELETE /api/v1/admin/users/{id}`
Supprimer un utilisateur.

---

## 9. Déploiement

### 9.1 Docker Compose (Production)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:14-alpine
    environment:
      POSTGRES_DB: ao_system
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    build: ./backend
    environment:
      - DATABASE_URL=postgresql+asyncpg://postgres:${DB_PASSWORD}@postgres:5432/ao_system
      - ENVIRONMENT=production
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./data:/app/data
    ports:
      - "8000:8000"

  frontend:
    build: ./aoo-gouvernance
    environment:
      - VITE_API_URL=https://api.votredomaine.com
    ports:
      - "3000:80"

  agent:
    build: ./src
    environment:
      - OPENROUTER_API_KEY=${OPENROUTER_API_KEY}
    volumes:
      - ./data:/app/data
    depends_on:
      - backend

volumes:
  postgres_data:
```

### 9.2 Nginx Configuration

```nginx
server {
    listen 80;
    server_name votredomaine.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl;
    server_name votredomaine.com;
    
    ssl_certificate /etc/letsencrypt/live/votredomaine.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/votredomaine.com/privkey.pem;
    
    # Frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }
    
    # API Backend
    location /api {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Upload size
        client_max_body_size 50M;
    }
}
```

---

## 10. Troubleshooting

### 10.1 Problèmes Courants

#### Base de données non accessible
```bash
# Vérifier PostgreSQL
sudo systemctl status postgresql

# Vérifier connexion
psql -U postgres -h localhost -d ao_system
```

#### Erreur CORS
- Vérifier `CORS_ORIGINS` dans `.env`
- S'assurer que l'URL frontend est correcte

#### Token JWT expiré
- Vérifier `ACCESS_TOKEN_EXPIRE_MINUTES`
- Implémenter refresh token si nécessaire

#### OCR lent
- Réduire le DPI (200 au lieu de 300)
- Utiliser EasyOCR pour documents simples
- Paralléliser avec plus de workers

#### JSON mal formé
- Vérifier les logs de l'agent
- Le `json_cleaner.py` tente de réparer automatiquement
- Augmenter `max_tokens` du LLM

### 10.2 Logs Utiles

```bash
# Backend logs
tail -f backend/logs/app.log

# Agent logs
tail -f logs/agent.log

# PostgreSQL logs
tail -f /var/log/postgresql/postgresql-14-main.log
```

### 10.3 Commandes de Debug

```bash
# Tester la connexion DB
cd backend
python -c "from app.database import engine; print(engine.url)"

# Vérifier les migrations
alembic current

# Tester l'OCR
python -c "from src.services.ocr.engine import OCREngine; print(OCREngine().extract_text('test.pdf'))"

# Vérifier l'API
curl http://localhost:8000/api/v1/health
```

---

## 📝 Changelog

### v1.0.0 (2024-01)
- Release initiale
- Upload multi-fichiers PDF
- OCR avec PaddleOCR
- Analyse IA via OpenRouter
- Dashboard React
- Authentification Google OAuth2

---

<p align="center">
  <strong>Agent OCR AI</strong> - Documentation Technique v1.0
</p>
