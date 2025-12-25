# Documentation - Agent OCR AI

## Vue d'ensemble

Agent OCR AI est un projet Python modulaire conçu pour l'analyse automatisée de documents et l'extraction de texte via OCR (Reconnaissance Optique de Caractères). Il est spécialisé dans l'analyse des Appels d'Offres Marocains selon le Décret 2-22-431.

Le système traite des documents PDF, extrait le texte via OCR, le découpe en chunks, puis utilise un modèle de langage (via OpenRouter) pour analyser et structurer les informations clés en JSON.

## Architecture

Le projet suit une architecture modulaire avec séparation claire des responsabilités :

### Structure des dossiers

```
src/
├── cli/                    # Interface en ligne de commande
├── config/                 # Configuration et paramètres
├── domain/                 # Modèles de domaine et énumérations
├── infrastructure/         # Services d'infrastructure (filesystem, logging, clients externes)
├── orchestrator/           # Orchestration des agents et workflows
└── services/               # Services métier
    ├── analysis/           # Moteur d'analyse et prompts
    └── ocr/                # Moteur OCR et worker
```

### Composants principaux

#### AOAgent (orchestrator/ao_agent.py)
- Classe principale orchestrant le workflow complet
- Gère la détection de nouveaux projets
- Coordonne OCR et analyse IA
- Gère l'archivage des documents traités

#### OCREngine (services/ocr/engine.py)
- Gère l'extraction de texte des PDF via PaddleOCR
- Convertit les pages PDF en images avec pdf2image
- Applique l'OCR page par page avec gestion d'erreurs

#### AnalysisEngine (services/analysis/engine.py)
- Analyse le texte extrait via un modèle LLM
- Découpe le texte en chunks de 3000 caractères
- Génère un JSON structuré avec les informations extraites

#### OCRWorker (services/ocr/worker.py)
- Wrapper autour de OCREngine avec système de cache
- Évite de retraiter les mêmes PDF

## Installation

### Prérequis
- Python 3.8+
- Dépendances listées dans `requirements.txt`

### Installation des dépendances
```bash
pip install -r requirements.txt
```

### Configuration
- Modifier `src/config/settings.py` pour ajuster les chemins
- Configurer les variables d'environnement pour OpenRouter (voir `.env.example`)

## Utilisation

### Mode surveillance (recommandé)
```bash
python -m src.cli.main --mode watch --interval 30
```

Le système surveille le dossier `data/input/` toutes les 30 secondes et traite automatiquement les nouveaux projets.

### Structure des données d'entrée
```
data/input/
└── nom_projet/          # Dossier par projet (ex: ao_1)
    └── document.pdf     # PDF à analyser
```

### Sortie
- `data/ocr/nom_projet/` : Textes extraits par OCR
- `data/output/nom_projet.json` : Analyse structurée en JSON
- `logs/` : Logs détaillés du processus

## Cache OCR

Les résultats OCR sont mis en cache dans `.ocr_cache/` pour éviter de retraiter les mêmes PDF.

Pour forcer une nouvelle extraction :
```powershell
Remove-Item -Recurse -Force .ocr_cache
```

## Analyse IA

### Processus de chunking
- Le texte complet est découpé en blocs de ~3000 caractères
- Chaque chunk est analysé séparément par le LLM
- Les résultats partiels sont fusionnés

### Prompts utilisés
- **SYSTEM_PROMPT** : Définit le rôle de l'expert en marchés publics marocains
- **USER_TEMPLATE** : Format d'extraction des informations

### Format de sortie JSON
Le JSON généré contient des informations structurées sur :
- Informations générales (client, objet, numéro AO, etc.)
- Garanties financières
- Visite des lieux
- Et autres données extraites du document

## Dépannage

### OCR vide
- Vérifier la qualité du PDF (texte visible, non chiffré)
- Augmenter le DPI dans `OCREngine.extract_text()` (actuellement 150)
- Vérifier les logs pour le résultat brut OCR de la première page

### Erreurs de cache
- Supprimer le dossier `.ocr_cache/`
- Vérifier les permissions d'écriture

### Erreurs LLM
- Vérifier la configuration OpenRouter
- Augmenter `max_retries` dans `AnalysisEngine`

### Logs détaillés
Les logs incluent :
- Nombre de pages détectées
- Résultat brut OCR pour la première page
- Nombre de chunks générés
- Progression de l'analyse par chunk

## API Reference

### AOAgent

#### `__init__()`
Initialise l'agent avec logger et moteur d'analyse.

#### `watch(interval: int)`
Surveille les nouveaux projets toutes les `interval` secondes.

#### `run_project(project_dir: Path)`
Traite un projet complet : OCR + analyse + archivage.

### OCREngine

#### `__init__()`
Initialise PaddleOCR avec configuration française.

#### `extract_text(pdf_path: str) -> str`
Extrait le texte de toutes les pages du PDF.

### AnalysisEngine

#### `__init__(max_retries: int = 2)`
Initialise le client OpenRouter.

#### `analyze(texts: list[str], logger=None) -> dict`
Analyse la liste de textes et retourne un dict JSON.

### Fonctions utilitaires

#### `chunk_text(text: str, max_chars: int = 3000) -> list[str]`
Découpe le texte en chunks de taille maximale.

#### `clean_json(raw: str) -> str`
Nettoie et valide le JSON brut du LLM.

## Développement

### Ajouter un nouveau type d'analyse
1. Modifier les prompts dans `services/analysis/prompts.py`
2. Ajuster le format JSON attendu
3. Tester avec des données d'exemple

### Étendre l'OCR
- Support pour d'autres langues : modifier `lang` dans `OCREngine.__init__()`
- Améliorer la qualité : ajuster DPI et paramètres pdf2image

### Tests
- Ajouter des tests unitaires pour chaque composant
- Utiliser des PDF de test pour valider l'OCR

## Licence

MIT