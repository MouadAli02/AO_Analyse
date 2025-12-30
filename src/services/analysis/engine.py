import json

from src.services.analysis.prompts import SYSTEM_PROMPT, USER_TEMPLATE
from src.services.analysis.json_cleaner import clean_json
from src.infrastructure.openrouter_client import create_client


class AnalysisEngine:
    def __init__(self, max_retries: int = 2):
        self.client, self.model = create_client()
        self.max_retries = max_retries


    def analyze(self, texts: list[str], logger=None) -> dict:
        combined = "\n".join(texts)

        if logger:
            logger.info(f"Texte combiné : {len(combined)} caractères")

        for attempt in range(1, self.max_retries + 1):
            try:
                if logger:
                    logger.info(f"[DEBUG] Appel LLM (tentative {attempt}) avec prompt SYSTEM et USER.")
                # Utilise json.dumps pour échapper correctement le texte dans le prompt
                prompt = USER_TEMPLATE.format(
                    text_content=json.dumps(combined)[1:-1]
                )
                response = self.client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {
                            "role": "user",
                            "content": prompt,
                        },
                    ],
                    temperature=0,
                    response_format={"type": "json_object"},
                )

                raw = response.choices[0].message.content
                if logger:
                    logger.info(f"[DEBUG] Réponse LLM brute : {raw}")
                # Exporte la réponse brute dans un fichier pour debug
                try:
                    with open("debug_llm_raw.txt", "a", encoding="utf-8") as f:
                        f.write("\n--- NOUVELLE REPONSE ---\n")
                        f.write(raw)
                        f.write("\n")
                except Exception as file_err:
                    if logger:
                        logger.error(f"[DEBUG] Impossible d'écrire debug_llm_raw.txt : {file_err}")
                cleaned = clean_json(raw)
                if logger:
                    logger.info(f"[DEBUG] Réponse LLM nettoyée : {cleaned}")
                result = json.loads(cleaned)
                if logger:
                    logger.info("Analyse IA terminée avec succès.")
                return result

            except json.JSONDecodeError as e:
                last_error = e
                if logger:
                    logger.error(f"[ERROR] JSON invalide (tentative {attempt}/{self.max_retries}) : {raw}")
                    logger.error(f"[DEBUG] Exception JSONDecodeError : {e}")
                    logger.error(f"[DEBUG] Contenu nettoyé tenté : {cleaned}")
                # Tentative de correction automatique du JSON partiel
                try:
                    fixed = cleaned
                    if logger:
                        logger.info(f"[DEBUG] Tentative de correction JSON : {fixed}")
                    # Ajoute une accolade fermante si manquante
                    if fixed.count('{') > fixed.count('}'):
                        fixed = fixed + '}'
                    # Ajoute un crochet fermant si c'est un tableau
                    if fixed.count('[') > fixed.count(']'):
                        fixed = fixed + ']'
                    result = json.loads(fixed)
                    if logger:
                        logger.warning("Correction automatique du JSON partiel réussie.")
                        logger.info(f"[DEBUG] JSON corrigé : {fixed}")
                    return result
                except Exception as e2:
                    if logger:
                        logger.error(f"[DEBUG] Correction échouée : {e2}")
                        logger.error(f"[DEBUG] Contenu tenté : {fixed}")

        else:
            # ❌ Échec complet
            if logger:
                logger.error(f"Analyse IA échouée\nDernière erreur : {last_error}")
            raise RuntimeError(
                f"Analyse IA échouée\n"
                f"Dernière erreur : {last_error}"
            )
