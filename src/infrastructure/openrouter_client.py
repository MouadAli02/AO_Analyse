import os
from openai import OpenAI
from dotenv import load_dotenv


def create_client() -> tuple[OpenAI, str]:
    load_dotenv()

    api_key = os.getenv("OPENROUTER_API_KEY")
    model = os.getenv("OPENROUTER_MODEL")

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
<<<<<<< HEAD

    # Vérification rapide de la clé API
    try:
        client.models.list()
    except Exception as e:
        raise RuntimeError(f"Clé API OpenRouter invalide : {e}")

=======
>>>>>>> d4c6939662c2ab08820a85692d8c0ae5e906de22
    return client, model
