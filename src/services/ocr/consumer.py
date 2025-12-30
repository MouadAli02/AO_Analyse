
import pika
import json
import requests
import logging
from src.services.ocr.worker import ocr_worker
from src.services.analysis.engine import AnalysisEngine

def process_ocr_job(job):
    logging.basicConfig(level=logging.INFO)
    logger = logging.getLogger(__name__)
    try:
        logger.info(f"Job reçu: {job}")
        pdf_paths = job.get('pdfPath')
        ocr_job_id = job.get('ocrJobId')
        if not pdf_paths or not ocr_job_id:
            raise ValueError("Job invalide: 'pdfPath' ou 'ocrJobId' manquant.")

        # pdfPath peut être une chaîne ou une liste
        if isinstance(pdf_paths, str):
            pdf_paths = [pdf_paths]
        elif not isinstance(pdf_paths, list):
            raise ValueError("pdfPath doit être une chaîne ou une liste de chemins.")

        # 1. Traitement OCR sur chaque fichier
        texts = []
        for path in pdf_paths:
            try:
                text = ocr_worker(path)
                texts.append(text)
            except Exception as ocr_err:
                logger.error(f"Erreur OCR sur {path}: {ocr_err}")
                # Mise à jour du status en erreur
                url = f"http://localhost:3000/ocr/jobs/{ocr_job_id}/status"
                headers = {"Authorization": "Bearer super-secret-agent-token"}
                data = {"status": "error", "error": f"OCR error on {path}: {ocr_err}"}
                try:
                    requests.patch(url, json=data, headers=headers)
                except Exception as api_err:
                    logger.error(f"Erreur API backend: {api_err}")
                return

        # 2. Analyse AI sur tous les textes OCR
        try:
            analysis_engine = AnalysisEngine()
            result_json = analysis_engine.analyze(texts, logger=logger)
        except Exception as ai_err:
            logger.error(f"Erreur analyse AI: {ai_err}")
            # Mise à jour du status en erreur
            url = f"http://localhost:3000/ocr/jobs/{ocr_job_id}/status"
            headers = {"Authorization": "Bearer super-secret-agent-token"}
            data = {"status": "error", "error": str(ai_err)}
            try:
                requests.patch(url, json=data, headers=headers)
            except Exception as api_err:
                logger.error(f"Erreur API backend: {api_err}")
            return

        # 3. Envoi du JSON d'output au backend
        try:
            url = f"http://localhost:3000/ocr/jobs/{ocr_job_id}/output"
            headers = {"Authorization": "Bearer super-secret-agent-token"}
            data = {"output": result_json, "status": "done"}
            resp = requests.post(url, json=data, headers=headers)
            resp.raise_for_status()
            logger.info(f"Output JSON envoyé au backend pour job {ocr_job_id}")
        except Exception as api_err:
            logger.error(f"Erreur envoi output backend: {api_err}")
            # Mise à jour du status en erreur
            url = f"http://localhost:3000/ocr/jobs/{ocr_job_id}/status"
            data = {"status": "error", "error": str(api_err)}
            try:
                requests.patch(url, json=data, headers=headers)
            except Exception as api2_err:
                logger.error(f"Erreur API backend (output): {api2_err}")
            return
    except Exception as err:
        logger.error(f"Erreur générale: {err}")

def callback(ch, method, properties, body):
    try:
        job = json.loads(body)
        process_ocr_job(job)
        ch.basic_ack(delivery_tag=method.delivery_tag)
    except Exception as e:
        logging.error(f"Erreur callback: {e}")
        ch.basic_ack(delivery_tag=method.delivery_tag)  # On ack même en cas d'erreur pour éviter le blocage

if __name__ == "__main__":
    connection = pika.BlockingConnection(pika.ConnectionParameters('localhost'))
    channel = connection.channel()
    channel.queue_declare(queue='ocr_jobs', durable=True)
    channel.basic_qos(prefetch_count=1)
    channel.basic_consume(queue='ocr_jobs', on_message_callback=callback)
    print('En attente de jobs OCR...')
    channel.start_consuming()
