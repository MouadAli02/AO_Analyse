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
                response = self.client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {
                            "role": "user",
                            "content": USER_TEMPLATE.format(
                                text_content=combined
                            ),
                        },
                    ],
                    temperature=0,
                    response_format={"type": "json_object"},
                )

                raw = response.choices[0].message.content
                cleaned = clean_json(raw)
                result = json.loads(cleaned)
                if logger:
                    logger.info("Analyse IA terminée avec succès.")
                return result

            except json.JSONDecodeError as e:
                last_error = e
                if logger:
                    logger.error(f"[ERROR] JSON invalide (tentative {attempt}/{self.max_retries})")

        else:
            # ❌ Échec complet
            if logger:
                logger.error(f"Analyse IA échouée\nDernière erreur : {last_error}")
            raise RuntimeError(
                f"Analyse IA échouée\n"
                f"Dernière erreur : {last_error}"
            )
