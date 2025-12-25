import json

from src.services.analysis.prompts import SYSTEM_PROMPT, USER_TEMPLATE
from src.services.analysis.json_cleaner import clean_json
from src.services.analysis.chunker import chunk_text
from src.infrastructure.openrouter_client import create_client


class AnalysisEngine:
    def __init__(self, max_retries: int = 2):
        self.client, self.model = create_client()
        self.max_retries = max_retries

    def analyze(self, texts: list[str], logger=None) -> dict:
        combined = "\n".join(texts)

        chunks = chunk_text(combined)
        if logger:
            logger.info(f"Nombre de chunks générés : {len(chunks)}")
            for i, chunk in enumerate(chunks, 1):
                logger.debug(f"Chunk {i} : {len(chunk)} caractères")

        partial_results: list[dict] = []

        for idx, chunk in enumerate(chunks, start=1):
            last_error = None
            if logger:
                logger.info(f"Analyse du chunk {idx}/{len(chunks)} (longueur : {len(chunk)} caractères)")

            for attempt in range(1, self.max_retries + 1):
                try:
                    response = self.client.chat.completions.create(
                        model=self.model,
                        messages=[
                            {"role": "system", "content": SYSTEM_PROMPT},
                            {
                                "role": "user",
                                "content": USER_TEMPLATE.format(
                                    text_content=chunk
                                ),
                            },
                        ],
                        temperature=0,
                        response_format={"type": "json_object"},
                    )

                    raw = response.choices[0].message.content
                    cleaned = clean_json(raw)
                    partial_results.append(json.loads(cleaned))
                    if logger:
                        logger.info(f"Chunk {idx} analysé avec succès.")
                    break  # ✅ chunk réussi

                except json.JSONDecodeError as e:
                    last_error = e
                    if logger:
                        logger.error(f"[ERROR] JSON invalide bloc {idx} (tentative {attempt}/{self.max_retries})")

            else:
                # ❌ Ce bloc a échoué complètement
                if logger:
                    logger.error(f"Analyse IA échouée sur le bloc {idx}\nDernière erreur : {last_error}")
                raise RuntimeError(
                    f"Analyse IA échouée sur le bloc {idx}\n"
                    f"Dernière erreur : {last_error}"
                )

        # 🔁 Fusion finale
        if logger:
            logger.info(f"Fusion finale de {len(partial_results)} résultats de chunks.")
        return self._merge_results(partial_results)

    def _merge_results(self, results: list[dict]) -> dict:
        """
        Fusionne les résultats partiels.
        La première valeur non vide gagne.
        """
        final: dict = {}

        for result in results:
            for key, value in result.items():
                if key not in final or final[key] in (None, "", [], {}):
                    final[key] = value

        return final
