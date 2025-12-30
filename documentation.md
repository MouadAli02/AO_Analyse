## Analyse IA : Gemini

Vous pouvez utiliser l'API Gemini directement (Google AI) pour l'analyse documentaire :
- Ajoutez votre clé API Gemini dans `.env` sous `GEMINI_API_KEY`.
- Utilisez la classe `GeminiAnalysisEngine` (`src/services/analysis/engine2_1.py`).
- Exemple :
```python
from src.services.analysis.engine2_1 import GeminiAnalysisEngine
engine = GeminiAnalysisEngine()
result = engine.analyze([texte_ocr], user_prompt)
```
```
Le prompt doit être adapté au format Gemini.


# Documentation Agent OCR AI

## Présentation
Agent OCR AI est une solution Python modulaire pour l’automatisation de l’analyse documentaire, combinant OCR (PaddleOCR/EasyOCR), analyse IA (LLM), orchestration RabbitMQ, et intégration backend (NestJS).

## Architecture & Workflow

1. **Backend NestJS** :
    - Publie des jobs OCR dans RabbitMQ (file ocr_jobs)
    - Reçoit les résultats JSON via HTTP
2. **RabbitMQ** :
    - File d’attente asynchrone pour les jobs OCR
3. **Agent Python (Consumer)** :
    - Récupère les jobs depuis RabbitMQ
    - Effectue l’OCR (PaddleOCR ou EasyOCR, au choix)
    - Analyse le texte via LLM (OpenRouter, GPT, etc.)
    - Envoie le JSON d’output au backend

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

**Q : Comment changer le moteur OCR ?**
A : Modifier l’import et l’instanciation dans `worker.py`.