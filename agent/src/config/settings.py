import os
from pathlib import Path
from dotenv import load_dotenv

# Charge les variables d'environnement depuis le .env à la racine du projet
load_dotenv(dotenv_path=Path(__file__).resolve().parents[2] / ".env", override=True)

BASE_DIR = Path(__file__).resolve().parents[3]

def get_path_env(var_name, default):
	value = os.getenv(var_name)
	if value:
		return (BASE_DIR / value).resolve() if not os.path.isabs(value) else Path(value)
	return (BASE_DIR / default).resolve()

INPUT_DIR = get_path_env("INPUT_DIR", "agent/data/input")
OCR_DIR = get_path_env("OCR_DIR", "agent/data/ocr")
OUTPUT_DIR = get_path_env("OUTPUT_DIR", "agent/data/output")
ARCHIVE_DIR = get_path_env("ARCHIVE_DIR", "agent/data/archive")
LOGS_DIR = get_path_env("LOGS_DIR", "agent/logs")
