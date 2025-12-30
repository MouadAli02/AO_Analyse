import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

from src.config.settings import INPUT_DIR, OCR_DIR, OUTPUT_DIR, ARCHIVE_DIR
from src.services.ocr.worker import ocr_worker
from src.services.analysis.engine import AnalysisEngine
from src.infrastructure.filesystem import save_text, save_json, ensure_dir, compute_file_hash
from src.infrastructure.logging import setup_logger


class AOAgent:
    def __init__(self):
        self.logger = setup_logger("AOAgent")
        # Pour OpenRouter (LLM via OpenRouter)
        # from src.services.analysis.engine import AnalysisEngine
        # self.analysis_engine = AnalysisEngine()

        # Pour Gemini (LLM via API Gemini directe)
        # from src.services.analysis.engine2_1 import GeminiAnalysisEngine
        # from src.services.analysis.prompts import USER_TEMPLATE
        # self.analysis_engine = GeminiAnalysisEngine()

        self.analysis_engine = AnalysisEngine()  # <-- Choisir le moteur ici
        self.processed_projects = set()

    def run_project(self, project_dir: Path):
        project_name = project_dir.name
        self.logger.info(f" Nouveau projet détecté : {project_name}")

        pdfs = list(project_dir.glob("*.pdf"))
        if not pdfs:
            self.logger.warning(" Aucun PDF trouvé")
            return

        # Dossiers projet
        ocr_dir = OCR_DIR / project_name
        ensure_dir(ocr_dir)

        texts = []

        # OCR parallélisé
        with ThreadPoolExecutor() as executor:
            results = executor.map(ocr_worker, map(str, pdfs))

        for pdf, text in zip(pdfs, results):
            txt_path = ocr_dir / (pdf.stem + ".txt")
            save_text(txt_path, text)
            texts.append(text)


        # Analyse IA avec logs détaillés
        try:
            self.logger.info(f"Début de l'analyse IA pour {project_name} (nombre de textes : {len(texts)})")
            # Pour OpenRouter :
            # result = self.analysis_engine.analyze(texts, logger=self.logger)

            # Pour Gemini :
            # result = self.analysis_engine.analyze(texts, USER_TEMPLATE, logger=self.logger)

            result = self.analysis_engine.analyze(texts, logger=self.logger)  # <-- Adapter selon le moteur
            self.logger.info(f"Analyse IA terminée pour {project_name}")
        except Exception as e:
            self.logger.error(f" Analyse IA échouée : {e}")
            return  #  ON STOPPE UNIQUEMENT EN CAS D’ERREUR

        # Sauvegarde JSON
        output_path = OUTPUT_DIR / f"{project_name}.json"
        save_json(output_path, result)

        self.logger.info(f" Projet terminé → {output_path}")

        # Archivage
        archive_dir = ARCHIVE_DIR / project_name
        ensure_dir(archive_dir)
        for pdf in pdfs:
            pdf.rename(archive_dir / pdf.name)


    def watch(self, interval: int = 30):
        self.logger.info(f"Surveillance active : {INPUT_DIR}")
        ensure_dir(INPUT_DIR)

        while True:
            for project_dir in INPUT_DIR.iterdir():
                if not project_dir.is_dir():
                    continue

                if project_dir.name in self.processed_projects:
                    continue

                success = self.run_project(project_dir)
                if success:
                    self.processed_projects.add(project_dir.name)

                

            time.sleep(interval)
