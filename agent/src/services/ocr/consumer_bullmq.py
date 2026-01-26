import redis
import json
import logging
import time
from agent.src.services.ocr.worker import ocr_worker
from agent.src.services.analysis.engine import AnalysisEngine

QUEUE_NAME = 'ocr_jobs'
REDIS_HOST = 'localhost'
REDIS_PORT = 6379
REDIS_DB = 0

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

r = redis.Redis(host=REDIS_HOST, port=REDIS_PORT, db=REDIS_DB)


def process_ocr_job(job):
    logger.info(f"Job reçu: {job}")
    pdf_paths = job.get('pdfPath')
    ocr_job_id = job.get('ocrJobId')
    if not pdf_paths or not ocr_job_id:
        logger.error("Job invalide: 'pdfPath' ou 'ocrJobId' manquant.")
        return
    if isinstance(pdf_paths, str):
        pdf_paths = [pdf_paths]
    texts = []
    for path in pdf_paths:
        try:
            text = ocr_worker(path)
            texts.append(text)
        except Exception as ocr_err:
            logger.error(f"Erreur OCR sur {path}: {ocr_err}")
            return
    try:
        analysis_engine = AnalysisEngine()
        result_json = analysis_engine.analyze(texts, logger=logger)
        logger.info(f"Analyse IA terminée pour job {ocr_job_id}")
        # Ici, tu peux envoyer le résultat où tu veux (API, fichier, etc.)
    except Exception as ai_err:
        logger.error(f"Erreur analyse IA: {ai_err}")
        return


def main():
    logger.info(f"En attente de jobs OCR sur la queue Redis '{QUEUE_NAME}'...")
    while True:
        job = r.blpop(QUEUE_NAME, timeout=5)
        if job:
            _, data = job
            try:
                job_data = json.loads(data)
                process_ocr_job(job_data)
            except Exception as e:
                logger.error(f"Erreur lors du traitement du job: {e}")
        else:
            time.sleep(1)

if __name__ == "__main__":
    main()