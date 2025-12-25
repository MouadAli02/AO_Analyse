import json
from src.services.analysis.prompts import SYSTEM_PROMPT, USER_TEMPLATE
from src.services.analysis.json_cleaner import clean_json
from src.infrastructure.openrouter_client import create_client


class AnalysisEngine:
    def __init__(self, max_retries: int = 2):
        self.client, self.model = create_client()
        self.max_retries = max_retries

    def analyze(self, texts: list[str]) -> dict:
        combined = "\n".join(texts)
        last_error = None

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

                # 🔴 VALIDATION STRICTE
                return json.loads(cleaned)

            except json.JSONDecodeError as e:
                last_error = e
                print(
                    f"[ERROR] JSON invalide (tentative {attempt}/{self.max_retries})"
                )

        # ❌ ÉCHEC TOTAL
        raise RuntimeError(
            f"Analyse IA échouée : JSON invalide après {self.max_retries} tentatives\n"
            f"Dernière erreur : {last_error}"
        )
