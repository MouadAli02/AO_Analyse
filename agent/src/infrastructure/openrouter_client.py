import os
from openai import OpenAI, APIConnectionError, AuthenticationError
from dotenv import load_dotenv
import logging

logger = logging.getLogger(__name__)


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
        timeout=30.0,
    )

    # Vérification rapide de la clé API (optionnelle, peut échouer si pas de connexion)
    try:
        client.models.list()
        logger.info("✓ Connexion OpenRouter établie avec succès")
    except APIConnectionError as e:
        logger.warning(f"⚠️  Impossible de vérifier la connexion OpenRouter (pas de réseau) : {e}")
        logger.warning("   → Le client sera créé, mais les requêtes échoueront sans connexion internet")
        # On ne lève pas d'erreur ici - le client peut quand même être créé
    except AuthenticationError as e:
        raise RuntimeError(f"❌ Clé API OpenRouter invalide ou expirée : {e}")
    except Exception as e:
        logger.warning(f"⚠️  Impossible de vérifier la clé API : {e}")
        logger.warning("   → Le client sera créé, vérification ignorée")

    return client, model
