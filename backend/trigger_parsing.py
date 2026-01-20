"""Script pour déclencher manuellement le parsing d'un fichier JSON dans output."""
import asyncio
import sys
from pathlib import Path

# Ajouter le dossier backend au path
sys.path.insert(0, str(Path(__file__).parent))

from app.database import AsyncSessionLocal
from app.services.parser_service import ParserService
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def trigger_parsing():
    """Déclenche le parsing du fichier JSON dans output."""
    output_dir = Path("../data/output")
    
    # Trouver les fichiers JSON
    json_files = list(output_dir.glob("ao_*.json"))
    
    if not json_files:
        logger.error("❌ Aucun fichier JSON trouvé dans output/")
        return
    
    logger.info(f"📁 {len(json_files)} fichier(s) JSON trouvé(s)")
    
    async with AsyncSessionLocal() as db:
        for json_file in json_files:
            logger.info(f"🔄 Parsing: {json_file.name}")
            try:
                result = await ParserService.parse_and_validate_json(db, json_file)
                if result:
                    logger.info(f"✅ Parsing réussi: {json_file.name}")
                else:
                    logger.error(f"❌ Parsing échoué: {json_file.name}")
            except Exception as e:
                logger.error(f"❌ Erreur lors du parsing de {json_file.name}: {e}", exc_info=True)


if __name__ == "__main__":
    asyncio.run(trigger_parsing())
