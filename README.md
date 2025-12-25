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
- `data/input/` — Place input documents here
- `data/output/` — Processed output files
- `data/ocr/` — OCR results
- `data/archive/` — Archived documents

## Logging
Logs are stored in the `logs/` directory.

## Contributing
Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## License
[MIT](LICENSE)
