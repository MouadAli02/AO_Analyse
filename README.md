## Analyse IA : Gemini

Vous pouvez utiliser l'analyse IA via l'API Gemini directement (Google AI) avec la classe `GeminiAnalysisEngine` :
- La clé API Gemini doit être renseignée dans `.env` sous `GEMINI_API_KEY`.
- Le moteur charge automatiquement la clé depuis l'environnement.
- Exemple d'utilisation :
```python
from src.services.analysis.engine2_1 import GeminiAnalysisEngine
engine = GeminiAnalysisEngine()
result = engine.analyze([texte_ocr], user_prompt)
```
```
Le prompt doit être adapté au format Gemini (voir USER_TEMPLATE).

## FAQ

**Q : Comment utiliser Gemini directement ?**
A : Utilisez `GeminiAnalysisEngine` et renseignez la clé dans `.env`.
# Agent OCR AI

Agent OCR AI est un projet Python modulaire pour l’automatisation de l’analyse documentaire et l’OCR (Reconnaissance Optique de Caractères). Il intègre une interface CLI, un consumer RabbitMQ, une architecture flexible (PaddleOCR/EasyOCR), et l’analyse IA via LLM.

## Fonctionnalités principales
- **Traitement OCR automatisé** (PDF multi-pages, cache, choix du moteur)
- **Analyse documentaire IA** (extraction structurée via LLM)
- **Intégration RabbitMQ** (gestion asynchrone des jobs OCR)
- **Architecture modulaire** (ajout facile de moteurs OCR/IA)
- **Logs détaillés et gestion d’erreurs**
- **Post-traitement JSON robuste** (auto-fix JSON partiel)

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

## Prérequis
- Python 3.8+
- RabbitMQ (pour la file ocr_jobs)
- Installer les dépendances :
```bash
pip install -r requirements.txt
```

## Choix du moteur OCR
Deux moteurs sont disponibles :
- **PaddleOCR** (par défaut, précis, supporte le français)
- **EasyOCR** (plus rapide, multi-langues)

Pour utiliser EasyOCR dans le workflow, modifiez l’appel à `ocr_worker` dans `src/services/ocr/worker.py` :
```python
from src.services.ocr.engine2_0 import EasyOCREngine
engine = EasyOCREngine()
# ...
```
Ou utilisez le paramètre `engine_type` si vous avez ajouté le switch dynamique.

## Lancer le consumer RabbitMQ
Depuis la racine du projet :
```bash
python src/services/ocr/consumer.py
```
Le consumer écoute la file ocr_jobs, traite chaque job (OCR + analyse IA), et envoie le résultat JSON au backend via HTTP.

## Lancer le mode CLI (surveillance de dossiers)
```bash
python -m src.cli.main --mode watch --interval 30
```

## Gestion du cache OCR
Les résultats OCR sont stockés dans `.ocr_cache/`. Pour forcer un nouveau traitement, supprimez ce dossier :
```powershell
Remove-Item -Recurse -Force .ocr_cache
```

## Configuration
Modifiez `src/config/settings.py` et `.env` pour les chemins, l’API key, le modèle LLM, etc.

## Débogage et logs
- Les réponses brutes du LLM sont dans `debug_llm_raw.txt`.
- Les logs détaillés sont dans `logs/`.
- Si l’analyse échoue, vérifiez le prompt, la taille du texte, et le modèle utilisé.

## Conseils
- Pour les gros documents, le texte est découpé en blocs pour éviter de dépasser la limite du LLM.
- Si vous obtenez une erreur sur "nom" ou un JSON tronqué, réduisez la taille du texte envoyé ou découpez-le.

## Contribution
Pull requests bienvenues. Pour toute évolution majeure, ouvrez une issue pour discussion.



## OCR Cache
OCR results are cached in the `.ocr_cache/` folder. To force a new OCR extraction, delete this folder:

```powershell
Remove-Item -Recurse -Force .ocr_cache
```

## Logging
Logs are stored in the `logs/` directory and include debug, errors, and LLM raw output.

## Troubleshooting
- If OCR results are empty, check the quality and format of your PDF (text must be visible and not encrypted/scanned poorly).
- Ensure the input PDF is in the correct subfolder under `data/input/`.
- If you get a `FileNotFoundError` for cache, ensure the `.ocr_cache/` directory exists or let the script recreate it.
- For debugging, logs will show the number of pages detected and the raw OCR result for the first page.
- If analysis fails with JSON errors, check `debug_llm_raw.txt` and try a different LLM model.

## Tips
- To debug OCR output, you can temporarily add code to save the first page image from `pdf2image` for manual inspection.
- The chunking logic splits the full OCR text into blocks of ~3000 characters for LLM analysis.

## Contributing
Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.
