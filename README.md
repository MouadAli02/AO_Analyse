# Agent OCR AI

Agent OCR AI is a modular Python project designed for automated document analysis and OCR (Optical Character Recognition) workflows. It features a CLI interface, robust logging, and a flexible architecture for integrating various OCR and analysis engines.

## Features
- **Automated OCR processing** for multi-page PDFs with cache
- **Document analysis** and extraction using LLMs (OpenRouter)
- **Configurable via settings and .env** (model, API key, paths)
- **Modular architecture** for easy extension and maintenance
- **Detailed logging and error handling** (debug, raw LLM output)
- **Robust JSON post-processing** (auto-fix for partial/malformed JSON)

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


## Getting Started & Recommendations

### Prerequisites
- Python 3.8+
- Install dependencies:
  ```bash
  pip install -r requirements.txt
  ```

### Model Choice
- For best results, use a reliable LLM for JSON (e.g. `openai/gpt-3.5-turbo`).
- Free models (e.g. `nvidia/nemotron-3-nano-30b-a3b:free`) may return incomplete or malformed JSON.

### Usage
Run the main CLI in watch mode (processes documents every 30 seconds):
```bash
python -m src.cli.main --mode watch --interval 30
```

### Debugging LLM Output
- All raw LLM responses are saved in `debug_llm_raw.txt` for troubleshooting.
- If analysis fails, check this file and logs for the exact model output.

### Configuration
Edit settings in `src/config/settings.py` to adjust paths, intervals, and other parameters.


## Data Folders
- `data/input/` — Place input documents here (per project)
- `data/output/` — Processed output files (JSON)
- `data/ocr/` — OCR results (TXT per PDF)
- `data/archive/` — Archived documents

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

## License
[MIT](LICENSE)
