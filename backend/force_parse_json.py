"""Script pour forcer le parsing des fichiers JSON non traités."""
import asyncio
import logging
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))

from app.config import settings
from app.database import init_db, close_db, AsyncSessionLocal
from app.services.parser_service import ParserService
from app.models import AppelOffre
from sqlalchemy import select
from sqlalchemy.orm import selectinload

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


async def check_ao_exists(db, ao_id: str) -> bool:
    """Vérifie si un AO existe en base."""
    stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
        selectinload(AppelOffre.extraction),
        selectinload(AppelOffre.donnees_metier)
    )
    result = await db.execute(stmt)
    ao = result.scalar_one_or_none()
    
    if ao:
        logger.info(f"  AO existe: {ao_id}")
        logger.info(f"  Status: {ao.status}")
        logger.info(f"  Business status: {ao.business_status}")
        has_extraction = ao.extraction is not None
        logger.info(f"  Extraction: {'Oui' if has_extraction else 'Non'}")
        if has_extraction:
            logger.info(f"  Extraction ID: {ao.extraction.id}")
        has_donnees = ao.donnees_metier is not None
        logger.info(f"  Données métier: {'Oui' if has_donnees else 'Non'}")
        return True
    return False


async def force_parse_file(json_path: Path):
    """Force le parsing d'un fichier JSON."""
    logger.info("=" * 80)
    logger.info(f"🔍 Traitement du fichier: {json_path.name}")
    logger.info("=" * 80)
    
    # Extraire l'ID de l'AO depuis le nom du fichier
    ao_id = json_path.stem.replace('ao_', '')
    logger.info(f"📋 AO ID extrait: {ao_id}")
    
    # Vérifier la taille du fichier
    size = json_path.stat().st_size
    logger.info(f"📦 Taille: {size} bytes")
    
    if size == 0:
        logger.error("❌ Le fichier est vide!")
        return False
    
    # Initialiser la base de données
    await init_db()
    
    async with AsyncSessionLocal() as db:
        # Vérifier si l'AO existe déjà
        logger.info("🔍 Vérification de l'existence de l'AO en base...")
        exists = await check_ao_exists(db, ao_id)
        
        if exists:
            logger.info("⚠️  L'AO existe déjà en base")
            logger.info("   Le parsing va mettre à jour les données existantes")
        
        # Parser le fichier
        try:
            logger.info("🚀 Démarrage du parsing...")
            result = await ParserService.parse_and_validate_json(db, json_path)
            logger.info("✅ Parsing réussi!")
            logger.info(f"   AO ID: {result.get('id', 'N/A')}")
            
            # Vérifier à nouveau après le parsing
            logger.info("🔍 Vérification post-parsing...")
            await check_ao_exists(db, ao_id)
            
            return True
            
        except Exception as e:
            logger.error(f"❌ Erreur lors du parsing: {e}", exc_info=True)
            return False
        finally:
            await close_db()


async def scan_and_parse_all():
    """Scanne tous les fichiers JSON et parse ceux qui ne sont pas en base."""
    logger.info("=" * 80)
    logger.info("🔍 SCAN DES FICHIERS JSON NON TRAITÉS")
    logger.info("=" * 80)
    
    output_dir = settings.output_dir
    logger.info(f"📁 Dossier: {output_dir.resolve()}")
    
    # Lister tous les fichiers JSON
    json_files = sorted(output_dir.glob("ao_*.json"), key=lambda x: x.stat().st_mtime, reverse=True)
    logger.info(f"📄 {len(json_files)} fichiers JSON trouvés")
    
    if not json_files:
        logger.warning("⚠️  Aucun fichier JSON trouvé!")
        return
    
    # Initialiser la base
    await init_db()
    
    # Vérifier quels AO existent déjà
    to_parse = []
    
    async with AsyncSessionLocal() as db:
        for json_file in json_files:
            ao_id = json_file.stem.replace('ao_', '')
            stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
                selectinload(AppelOffre.extraction)
            )
            result = await db.execute(stmt)
            ao = result.scalar_one_or_none()
            
            if not ao:
                to_parse.append(json_file)
                logger.info(f"❌ Non traité: {json_file.name}")
            else:
                has_extraction = ao.extraction is not None
                status_icon = "✅" if has_extraction else "⚠️"
                logger.info(f"{status_icon} Traité: {json_file.name} (status: {ao.status}, extraction: {has_extraction})")
    
    await close_db()
    
    # Parser les fichiers non traités
    if not to_parse:
        logger.info("✅ Tous les fichiers sont déjà traités!")
        return
    
    logger.info("")
    logger.info(f"🔄 {len(to_parse)} fichiers à traiter")
    logger.info("=" * 80)
    
    for i, json_file in enumerate(to_parse, 1):
        logger.info(f"\n[{i}/{len(to_parse)}] Traitement de {json_file.name}")
        await force_parse_file(json_file)
        await asyncio.sleep(1)  # Petit délai entre les traitements


async def parse_specific_file(ao_id: str):
    """Parse un fichier spécifique par son ID."""
    json_file = settings.output_dir / f"ao_{ao_id}.json"
    
    if not json_file.exists():
        logger.error(f"❌ Fichier non trouvé: {json_file}")
        return False
    
    return await force_parse_file(json_file)


async def main():
    """Point d'entrée principal."""
    import argparse
    
    parser = argparse.ArgumentParser(description="Force le parsing des fichiers JSON")
    parser.add_argument(
        "--ao-id",
        help="ID de l'AO à parser (sans le préfixe 'ao_')"
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Parser tous les fichiers non traités"
    )
    
    args = parser.parse_args()
    
    if args.ao_id:
        success = await parse_specific_file(args.ao_id)
        sys.exit(0 if success else 1)
    elif args.all:
        await scan_and_parse_all()
    else:
        # Par défaut, scanner tous les fichiers
        await scan_and_parse_all()


if __name__ == "__main__":
    asyncio.run(main())
