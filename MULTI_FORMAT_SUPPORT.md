# Support Multi-Formats - Agent OCR AI

## Formats supportés

L'agent OCR supporte maintenant l'extraction de texte depuis plusieurs formats de documents :

### 📄 PDF
- Extraction via OCR (PaddleOCR ou EasyOCR)
- Configuration dans `.env` : `OCR_ENGINE=paddle` ou `OCR_ENGINE=easyocr`

### 📝 Word
- **Formats** : `.doc`, `.docx`
- Extraction du texte des paragraphes et tableaux
- **Dépendance** : `python-docx`

### 📊 Excel  
- **Formats** : `.xls`, `.xlsx`
- Extraction de toutes les feuilles
- Conversion des données tabulaires en texte structuré
- **Dépendances** : `pandas`, `openpyxl`, `xlrd`

### 📋 CSV
- **Format** : `.csv`
- Détection automatique de l'encodage (UTF-8, Latin1, ISO-8859-1, CP1252)
- Conversion en texte structuré
- **Dépendance** : `pandas`

## Installation

### 1. Installer les dépendances Python

```bash
pip install -r requirements.txt
```

Les nouvelles dépendances ajoutées :
- `python-docx>=1.1.0` - Pour Word
- `pandas>=2.0.0` - Pour Excel et CSV
- `openpyxl>=3.1.0` - Pour Excel (.xlsx)
- `xlrd>=2.0.0` - Pour Excel (.xls)

### 2. Vérifier l'installation

```bash
python test_extraction.py
```

## Utilisation

### Mode Watch (automatique)

```bash
python -m src.cli.main --mode watch --interval 10
```

L'agent surveille le dossier `data/input/` et traite automatiquement tous les documents supportés.

### Upload via API

Les endpoints d'upload acceptent maintenant tous les formats :

```python
# Backend API
ACCEPTED_EXTENSIONS = {'.pdf', '.zip', '.doc', '.docx', '.xls', '.xlsx', '.csv'}
```

### Extraction programmatique

```python
from src.services.ocr.document_extractor import DocumentExtractor

# Extraction depuis n'importe quel format supporté
text = DocumentExtractor.extract_text("mon_document.xlsx")
print(text)
```

## Architecture

### DocumentExtractor

Classe principale qui gère l'extraction selon le format :

- `_extract_from_pdf()` - OCR via PaddleOCR/EasyOCR
- `_extract_from_word()` - Extraction Word via python-docx
- `_extract_from_excel()` - Extraction Excel via pandas
- `_extract_from_csv()` - Extraction CSV via pandas

### Système de cache

Tous les documents sont mis en cache après extraction (basé sur le hash du fichier) dans `.ocr_cache/`.

## Exemple de flux

1. **Upload** : Déposer des fichiers (PDF, Word, Excel, CSV) dans `data/input/ao_XXXXX/`
2. **Extraction** : L'agent extrait le texte de chaque document
3. **Analyse IA** : Le texte est envoyé à l'IA pour analyse structurée
4. **Output** : Génération du JSON avec les données structurées
5. **Archive** : Déplacement des documents traités vers `data/archive/`

## Notes techniques

### Encodage CSV
Le système teste automatiquement plusieurs encodages pour les CSV :
- UTF-8
- Latin1  
- ISO-8859-1
- CP1252

### Tableaux Excel/Word
Les tableaux sont convertis en format texte avec séparateurs `|` pour préserver la structure.

### Performance
- **Cache** : Les documents identiques ne sont extraits qu'une seule fois
- **Parallélisation** : Traitement concurrent via ThreadPoolExecutor
- **Mémoire** : Pandas optimisé pour les gros fichiers Excel/CSV
