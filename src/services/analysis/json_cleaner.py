def clean_json(content: str) -> str:
    import logging
    logger = logging.getLogger(__name__)
    logger.info(f"[DEBUG] Contenu brut LLM : {content}")
    if "```" in content:
        content = content.split("```")[1]
    content = content.strip()
    # Remove leading 'json' (case-insensitive) and whitespace/newlines
    if content.lower().startswith('json'):
        content = content[4:].lstrip()
    logger.info(f"[DEBUG] Contenu nettoyé LLM : {content}")
    # Tentative d'extraction du bloc JSON le plus probable
    if not (content.startswith('{') and content.endswith('}')):
        start = content.find('{')
        end = content.rfind('}')
        if start != -1 and end != -1 and end > start:
            probable_json = content[start:end+1]
            logger.warning(f"[DEBUG] Extraction bloc JSON probable : {probable_json}")
            return probable_json
    return content
