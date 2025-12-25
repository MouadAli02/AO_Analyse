def clean_json(content: str) -> str:
    if "```" in content:
        content = content.split("```")[1]
    content = content.strip()
    # Remove leading 'json' (case-insensitive) and whitespace/newlines
    if content.lower().startswith('json'):
        content = content[4:].lstrip()
    return content
