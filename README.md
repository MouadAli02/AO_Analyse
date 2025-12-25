# Agent OCR AI

Agent OCR AI is a modular Python project designed for automated document analysis and OCR (Optical Character Recognition) workflows. It features a CLI interface, robust logging, and a flexible architecture for integrating various OCR and analysis engines.

## Features
- **Automated OCR processing** for documents in batch mode
- **Document analysis** and extraction using LLMs
- **Configurable via settings** for easy adaptation
- **Modular architecture** for easy extension and maintenance
- **Logging and error handling** for robust operation

## Project Structure
```
raw_llm_output.json         # Output from LLM analysis
requirements.txt            # Python dependencies
src/                        # Main source code
  cli/                      # Command-line interface
  config/                   # Configuration and settings
  domain/                   # Core domain models and enums
  infrastructure/           # Filesystem, logging, and external clients
  orchestrator/             # Agent and workflow orchestration
  services/                 # Document, OCR, and analysis services
    analysis/               # Analysis engine and prompts
    ocr/                    # OCR engine and worker
```

## Getting Started

### Prerequisites
- Python 3.8+
- Install dependencies:
  ```bash
  pip install -r requirements.txt
  ```

### Usage
Run the main CLI in watch mode (processes documents every 30 seconds):
```bash
python -m src.cli.main --mode watch --interval 30
```

### Configuration
Edit settings in `src/config/settings.py` to adjust paths, intervals, and other parameters.


## Data Folders
- `data/input/` — Place input PDF documents here (subfolders per project, e.g. `ao_1/`)
- `data/output/` — Processed output files (JSON)
- `data/ocr/` — OCR results (one TXT per PDF page)
- `data/archive/` — Archived documents

## OCR Cache
OCR results are cached in the `.ocr_cache/` folder. To force a new OCR extraction, delete this folder:

```powershell
Remove-Item -Recurse -Force .ocr_cache
```

## Logging
Logs are stored in the `logs/` directory. They include detailed information about chunking, OCR progress, and errors.

## Troubleshooting
- If OCR results are empty, check the quality and format of your PDF (text must be visible and not encrypted/scanned poorly).
- Ensure the input PDF is in the correct subfolder under `data/input/`.
- If you get a `FileNotFoundError` for cache, ensure the `.ocr_cache/` directory exists or let the script recreate it.
- For debugging, logs will show the number of pages detected and the raw OCR result for the first page.

## Tips
- To debug OCR output, you can temporarily add code to save the first page image from `pdf2image` for manual inspection.
- The chunking logic splits the full OCR text into blocks of ~3000 characters for LLM analysis.

## Contributing
Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## License
[MIT](LICENSE)
