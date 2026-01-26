
import json
import os
from agent.src.services.analysis.prompts import SYSTEM_PROMPT, USER_TEMPLATE
from agent.src.services.analysis.json_cleaner import clean_json
from agent.src.infrastructure.openrouter_client import create_client



class AnalysisEngine:
    def __init__(self, max_retries: int = 2):
        self.client, _ = create_client()
        self.max_retries = max_retries
        # Récupère la liste des modèles depuis l'env, séparés par virgule ou espace
        models_env = os.getenv("OPENROUTER_MODELS") or os.getenv("OPENROUTER_MODEL")
        if models_env:
            self.models = [m.strip() for m in models_env.replace(',', ' ').split() if m.strip()]
        else:
            self.models = ["google/gemini-2.0-flash-exp:free"]


    def analyze(self, texts: list[str], logger=None) -> dict:
        combined = "\n".join(texts)

        if logger:
            logger.info(f"Texte combiné : {len(combined)} caractères")

        last_error = None
        for model in self.models:
            for attempt in range(1, self.max_retries + 1):
                try:
                    if logger:
                        logger.info(f"[DEBUG] Appel LLM (modèle {model}, tentative {attempt}) avec prompt SYSTEM et USER.")
                    prompt = USER_TEMPLATE.format(
                        text_content=json.dumps(combined)[1:-1]
                    )
                    response = self.client.chat.completions.create(
                        model=model,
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
                        logger.error(f"[ERROR] JSON invalide (modèle {model}, tentative {attempt}/{self.max_retries}) : {raw}")
                        logger.error(f"[DEBUG] Exception JSONDecodeError : {e}")
                        logger.error(f"[DEBUG] Contenu nettoyé tenté : {cleaned}")
                    # Tentative de correction automatique du JSON partiel
                    try:
                        fixed = cleaned
                        if logger:
                            logger.info(f"[DEBUG] Tentative de correction JSON : {fixed}")
                        if fixed.count('{') > fixed.count('}'):
                            fixed = fixed + '}'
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
                except Exception as e:
                    last_error = e
                    if logger:
                        logger.error(f"[ERROR] Erreur LLM (modèle {model}, tentative {attempt}/{self.max_retries}) : {e}")
            # Si tous les essais échouent pour ce modèle, passe au suivant
            if logger:
                logger.warning(f"[WARNING] Modèle {model} échoué, passage au modèle suivant si disponible.")
        # ❌ Échec complet


        else:
            # ❌ Échec complet
            if logger:
                logger.error(f"Analyse IA échouée\nDernière erreur : {last_error}")
            raise RuntimeError(
                f"Analyse IA échouée\n"
                f"Dernière erreur : {last_error}"
            )
