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
        import os
        from dotenv import load_dotenv
        load_dotenv()
        self.logger = setup_logger("AOAgent")
        # Pas de sélection manuelle - on essaiera Gemini puis OpenRouter en fallback
        self.processed_projects = set()

    def run_project(self, project_dir: Path):
        project_name = project_dir.name
        self.logger.info(f" Nouveau projet détecté : {project_name}")

        # Chercher tous les types de fichiers acceptés
        supported_extensions = ['*.pdf', '*.doc', '*.docx', '*.xls', '*.xlsx', '*.csv']
        documents = []
        for ext in supported_extensions:
            documents.extend(list(project_dir.glob(ext)))
        
        if not documents:
            self.logger.warning(" Aucun document supporté trouvé (PDF, DOC, DOCX, XLS, XLSX, CSV)")
            return

        # Dossiers projet
        ocr_dir = OCR_DIR / project_name
        ensure_dir(ocr_dir)

        texts = []

        # OCR/Extraction parallélisée
        with ThreadPoolExecutor() as executor:
            results = executor.map(ocr_worker, map(str, documents))

        for doc, text in zip(documents, results):
            txt_path = ocr_dir / (doc.stem + ".txt")
            save_text(txt_path, text)
            texts.append(text)


        # Analyse IA avec système de fallback automatique
        result = None
        try:
            # 1. Essayer d'abord avec Gemini
            self.logger.info(f"🔍 Tentative d'analyse avec Gemini pour {project_name}")
            from src.services.analysis.engine2_1 import GeminiAnalysisEngine
            gemini_engine = GeminiAnalysisEngine()
            result = gemini_engine.analyze(texts, logger=self.logger)
            self.logger.info(f"✅ Analyse Gemini réussie pour {project_name}")
        except Exception as gemini_error:
            self.logger.warning(f"⚠️ Gemini a échoué : {gemini_error}")
            self.logger.info(f"🔄 Passage à OpenRouter en fallback...")
            try:
                # 2. Fallback vers OpenRouter si Gemini échoue
                from src.services.analysis.engine import AnalysisEngine
                openrouter_engine = AnalysisEngine()
                result = openrouter_engine.analyze(texts, logger=self.logger)
                self.logger.info(f"✅ Analyse OpenRouter réussie pour {project_name}")
            except Exception as openrouter_error:
                self.logger.error(f"❌ OpenRouter a également échoué : {openrouter_error}")
                self.logger.error(f"❌ Analyse IA complètement échouée pour {project_name}")
                return  # Arrêt si les deux moteurs échouent
        
        if result is None:
            self.logger.error(f"❌ Aucun résultat d'analyse obtenu pour {project_name}")
            return

        # Sauvegarde JSON
        output_path = OUTPUT_DIR / f"{project_name}.json"
        save_json(output_path, result)

        self.logger.info(f" Projet terminé → {output_path}")

        # Archivage
        archive_dir = ARCHIVE_DIR / project_name
        ensure_dir(archive_dir)
        for doc in documents:
            doc.rename(archive_dir / doc.name)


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
