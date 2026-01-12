
import os
import json
import requests
import logging


class GeminiAnalysisEngine:
    """
    AnalyseEngine alternatif utilisant l'API Gemini directement (Google AI).
    La clé API est chargée automatiquement depuis la variable d'environnement GEMINI_API_KEY.
    """
    def __init__(self, endpoint: str = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent"):
        self.api_key = os.environ.get("GEMINI_API_KEY", "")
        self.endpoint = endpoint
        self.logger = logging.getLogger(__name__)

    def analyze(self, texts: list[str], user_prompt: str = None, logger=None) -> dict:
        combined = "\n".join(texts)
        if logger:
            logger.info(f"Texte combiné : {len(combined)} caractères")
        # Prompt par défaut si non fourni
        if user_prompt is None:
            user_prompt = "{\"instruction\": \"Analyse le texte et retourne un JSON structuré.\", \"text_content\": \"{text_content}\"}"
        payload = {
            "contents": [
                {"role": "user", "parts": [{"text": user_prompt.replace("{text_content}", combined)}]}
            ]
        }
        params = {"key": self.api_key}
        try:
            resp = requests.post(self.endpoint, params=params, json=payload)
            resp.raise_for_status()
            result = resp.json()
            # Gemini retourne le texte dans result['candidates'][0]['content']['parts'][0]['text']
            raw = result["candidates"][0]["content"]["parts"][0]["text"]
            if logger:
                logger.info(f"Réponse Gemini brute : {raw}")
            return json.loads(raw)
        except Exception as e:
            if logger:
                logger.error(f"Erreur Gemini API : {e}")
            raise

__all__ = ["GeminiAnalysisEngine"]
