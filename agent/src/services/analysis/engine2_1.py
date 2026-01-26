

import os
import json
import requests
import logging
from agent.src.services.analysis.prompts import USER_TEMPLATE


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
        # Utilise USER_TEMPLATE de prompts.py si aucun prompt custom n'est fourni
        if user_prompt is None:
            user_prompt = USER_TEMPLATE
        prompt_text = user_prompt.replace("{text_content}", combined)
        payload = {
            "contents": [
                {"role": "user", "parts": [{"text": prompt_text}]}
            ]
        }
        params = {"key": self.api_key}
        try:
            resp = requests.post(self.endpoint, params=params, json=payload)
            resp.raise_for_status()
            result = resp.json()
            # Gemini retourne le texte dans result['candidates'][0]['content']['parts'][0]['text']
            raw = result.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            # Nettoyage des balises markdown ```json ... ```
            if raw.strip().startswith("```json"):
                raw = raw.strip()[7:]
            if raw.strip().startswith("```"):
                raw = raw.strip()[3:]
            if raw.strip().endswith("```"):
                raw = raw.strip()[:-3]
            return json.loads(raw.strip())
        except Exception as e:
            raise

__all__ = ["GeminiAnalysisEngine"]
