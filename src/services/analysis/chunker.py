def chunk_text(text: str, max_chars: int = 3000) -> list[str]:
    """
    Découpe le texte en blocs sûrs pour un modèle 8k tokens.
    3000 caractères ≈ 700–900 tokens.
    """
    chunks = []
    current = ""

    for line in text.splitlines():
        if len(current) + len(line) > max_chars:
            chunks.append(current)
            current = line + "\n"
        else:
            current += line + "\n"

    if current.strip():
        chunks.append(current)

    return chunks
