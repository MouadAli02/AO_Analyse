import json
from .prompts import SYSTEM_PROMPT, USER_TEMPLATE
from .json_cleaner import clean_json
from src.infrastructure.openrouter_client import create_client


class AnalysisEngine:
    def __init__(self):
        self.client, self.model = create_client()

    def analyze(self, texts: list[str]) -> dict:
        combined = "\n".join(texts)

        response = self.client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": USER_TEMPLATE.format(text_content=combined)},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )

        content = clean_json(response.choices[0].message.content)
        # Log raw content to a file for debugging
        with open('raw_llm_output.json', 'w', encoding='utf-8') as f:
            f.write(content)
        if not content:
            print("[ERROR] Response content is empty.")
            return {}
        try:
            return json.loads(content)
        except json.JSONDecodeError as e:
            print(f"[ERROR] Failed to decode JSON: {e}\nContent: {content}")
            return {}
