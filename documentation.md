# Documentation Agent OCR AI

## Présentation
Agent OCR AI est une solution Python modulaire pour l’automatisation de l’analyse documentaire, combinant OCR (PaddleOCR/EasyOCR), analyse IA (LLM via OpenRouter ou Gemini), orchestration RabbitMQ, et intégration backend (NestJS).

## Diagramme d’architecture technique

```
┌────────────┐      ┌────────────┐      ┌──────────────┐      ┌────────────┐
│ Utilisateur│─────▶│ Backend    │─────▶│ RabbitMQ     │─────▶│ Agent OCR  │
│ (API/Front)│      │ (NestJS)   │      │ (ocr_jobs)   │      │ (Python)   │
└────────────┘      └────────────┘      └──────────────┘      │            │
                                                                                                                         │ OCR Engine  │
                                                                                                                         │ (Paddle/    │
                                                                                                                         │  EasyOCR)   │
                                                                                                                         │ + Analyse   │
                                                                                                                         │   IA (LLM)  │
                                                                                                                         └─────┬───────┘
                                                                                                                                     │
                                                                                                                                     ▼
                                                                                                                    ┌──────────────┐
                                                                                                                    │ Backend      │
                                                                                                                    │ (NestJS)     │
                                                                                                                    │ (Résultat    │
                                                                                                                    │  JSON via    │
                                                                                                                    │  HTTP)       │
                                                                                                                    └──────────────┘
```

## Fonctionnalités principales
- Traitement OCR automatisé (PDF multi-pages, cache, choix du moteur)
- Analyse documentaire IA (extraction structurée via LLM)
- Intégration RabbitMQ (gestion asynchrone des jobs OCR)
- Architecture modulaire (ajout facile de moteurs OCR/IA)
- Logs détaillés et gestion d’erreurs
- Post-traitement JSON robuste (auto-fix JSON partiel)

## Structure du projet
```
requirements.txt            # Dépendances Python
src/
    cli/                      # Interface en ligne de commande
    config/                   # Paramètres et configuration
    domain/                   # Modèles et énumérations
    infrastructure/           # Fichiers, logs, clients externes
    orchestrator/             # Orchestration des agents
    services/
        analysis/               # Moteur d’analyse IA et prompts
        ocr/                    # Moteurs OCR (PaddleOCR, EasyOCR) et worker
data/
    input/                    # Documents à traiter
    output/                   # Résultats JSON
    ocr/                      # Résultats OCR (TXT)
    archive/                  # Archives
.ocr_cache/                 # Cache OCR (pour accélérer les traitements)
logs/                       # Logs détaillés
```

## Démarrage rapide

1. Installer les dépendances :
     ```bash
     pip install -r requirements.txt
     ```
2. Lancer RabbitMQ (service ou Docker)
3. Lancer le consumer OCR :
     ```bash
     python src/services/ocr/consumer.py
     ```
4. (Optionnel) Lancer le CLI en mode surveillance :
     ```bash
     python -m src.cli.main --mode watch --interval 30
     ```

## Configuration

- `.env` : API keys, modèle LLM, etc.
- `src/config/settings.py` : chemins, options OCR, intervalle, etc.
- `requirements.txt` : dépendances Python (easyocr, paddleocr, etc.)

## Choix du moteur OCR

- Par défaut : PaddleOCR (`src/services/ocr/engine.py`)
- Pour EasyOCR : utiliser `src/services/ocr/engine2_0.py` et modifier l’appel dans `worker.py`.
- Pour ajouter un moteur : créer une classe avec `extract_text(pdf_path)`.

## Analyse IA : OpenRouter et Gemini

- Par défaut : OpenRouter (`src/services/analysis/engine.py`)
- Pour Gemini (Google AI) : utiliser `src/services/analysis/engine2_1.py` et renseigner la clé dans `.env` (`GEMINI_API_KEY`).
- Le prompt doit être adapté au format du moteur choisi.

## Gestion du cache OCR

- Les résultats OCR sont stockés dans `.ocr_cache/`.
- Pour forcer un nouveau traitement, supprimez ce dossier :
    ```powershell
    Remove-Item -Recurse -Force .ocr_cache
    ```

## Logs & Debug

- Logs détaillés dans `logs/`
- Réponses brutes LLM dans `debug_llm_raw.txt`
- Si l’analyse IA échoue (ex : erreur "nom"), réduisez la taille du texte envoyé (chunking automatique recommandé)

## FAQ

**Q : Peut-on traiter des fichiers Word ?**
A : Non, il faut d’abord convertir en PDF.

**Q : Comment changer l’API key ?**
A : Modifier `.env`.

**Q : Comment ajouter un moteur OCR ?**
A : Créer un fichier dans `src/services/ocr/`, implémenter une classe avec `extract_text(pdf_path)`.

**Q : Où sont les logs ?**
A : Dans `logs/` et `debug_llm_raw.txt`.

**Q : Comment publier un job OCR ?**
A : Publier un message JSON dans la file RabbitMQ `ocr_jobs` avec au moins `pdfPath` et `ocrJobId`.

**Q : Comment changer le moteur OCR ou IA ?**
A : Modifier l’import et l’instanciation dans `worker.py` ou `ao_agent.py` (voir commentaires dans le code).