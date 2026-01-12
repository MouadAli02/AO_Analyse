import os
from openai import OpenAI
from dotenv import load_dotenv


def create_client() -> tuple[OpenAI, str]:
    load_dotenv()

    api_key = os.getenv("OPENROUTER_API_KEY")
    model = os.getenv("OPENROUTER_MODEL")
    if not model:
        # Si OPENROUTER_MODEL n'est pas défini, prendre le premier de OPENROUTER_MODELS
        models_env = os.getenv("OPENROUTER_MODELS")
        if models_env:
            # Prend le premier modèle de la liste (séparateur virgule ou espace)
            models = [m.strip() for m in models_env.replace(',', ' ').split() if m.strip()]
            if models:
                model = models[0]
    if not api_key or not model:
        raise RuntimeError("OPENROUTER_API_KEY ou MODEL manquant")

    client = OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=api_key,
        default_headers={
            "HTTP-Referer": "https://localhost",
            "X-Title": "AO-Agent",
        },
    )

    # Vérification rapide de la clé API
    try:
        client.models.list()
    except Exception as e:
        raise RuntimeError(f"Clé API OpenRouter invalide : {e}")

    return client, model
