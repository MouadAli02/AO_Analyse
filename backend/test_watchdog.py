"""Script de diagnostic pour tester le watchdog."""
import asyncio
import logging
from pathlib import Path
import sys

# Ajouter le répertoire parent au path
sys.path.insert(0, str(Path(__file__).parent))

from app.config import settings
from app.services.watchdog_service import WatchdogService
from app.database import init_db, AsyncSessionLocal, close_db
from app.services.parser_service import ParserService

# Configuration du logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


async def on_file_detected(json_path: Path):
    """Callback appelé lors de la détection d'un fichier."""
    logger.info(f"🎯 Fichier détecté par le watchdog: {json_path.name}")
    
    # Traiter le fichier
    async with AsyncSessionLocal() as db:
        try:
            await ParserService.parse_and_validate_json(db, json_path)
            logger.info(f"✅ Fichier traité avec succès: {json_path.name}")
        except Exception as e:
            logger.error(f"❌ Erreur lors du traitement: {e}", exc_info=True)


async def test_watchdog():
    """Teste le watchdog."""
    logger.info("=" * 80)
    logger.info("DIAGNOSTIC WATCHDOG")
    logger.info("=" * 80)
    
    # Afficher la configuration
    logger.info(f"📁 Dossier output surveillé: {settings.output_dir.resolve()}")
    logger.info(f"🔧 Watchdog activé: {settings.watchdog_enabled}")
    logger.info(f"⏱️  Délai de stabilité: {settings.file_stability_delay}s")
    logger.info(f"⏱️  Intervalle de polling: {settings.polling_interval}s")
    
    # Vérifier que le dossier existe
    if not settings.output_dir.exists():
        logger.error(f"❌ Le dossier output n'existe pas: {settings.output_dir}")
        return
    
    # Lister les fichiers existants
    json_files = list(settings.output_dir.glob("ao_*.json"))
    logger.info(f"📄 Fichiers JSON trouvés: {len(json_files)}")
    for json_file in json_files[:5]:  # Afficher seulement les 5 premiers
        logger.info(f"   - {json_file.name} ({json_file.stat().st_size} bytes)")
    
    # Initialiser la base de données
    logger.info("🗄️  Initialisation de la base de données...")
    await init_db()
    logger.info("✅ Base de données initialisée")
    
    # Démarrer le watchdog
    logger.info("🚀 Démarrage du watchdog...")
    loop = asyncio.get_running_loop()
    watchdog_service = WatchdogService(callback=on_file_detected)
    watchdog_service.start(loop=loop)
    
    if watchdog_service.is_alive():
        logger.info("✅ Watchdog démarré avec succès")
    else:
        logger.error("❌ Échec du démarrage du watchdog")
        return
    
    # Attendre et surveiller
    logger.info("👀 Surveillance en cours...")
    logger.info("💡 Créez un nouveau fichier JSON dans le dossier output pour tester")
    logger.info(f"   Exemple: {settings.output_dir / 'ao_test.json'}")
    logger.info("Press Ctrl+C pour arrêter")
    
    try:
        # Garder le programme en vie
        while True:
            await asyncio.sleep(10)
            if not watchdog_service.is_alive():
                logger.error("⚠️  Le watchdog s'est arrêté inopinément!")
                break
    except KeyboardInterrupt:
        logger.info("⏹️  Arrêt demandé par l'utilisateur")
    finally:
        # Arrêter le watchdog
        logger.info("🛑 Arrêt du watchdog...")
        watchdog_service.stop()
        logger.info("✅ Watchdog arrêté")
        
        # Fermer la base de données
        await close_db()
        logger.info("✅ Base de données fermée")


async def test_existing_files():
    """Teste le traitement des fichiers existants."""
    logger.info("=" * 80)
    logger.info("TEST DES FICHIERS EXISTANTS")
    logger.info("=" * 80)
    
    # Initialiser la base de données
    await init_db()
    
    # Lister les fichiers
    json_files = sorted(settings.output_dir.glob("ao_*.json"), key=lambda x: x.stat().st_mtime, reverse=True)
    
    if not json_files:
        logger.warning("⚠️  Aucun fichier JSON trouvé dans output")
        return
    
    logger.info(f"📄 {len(json_files)} fichiers JSON trouvés")
    
    # Traiter le fichier le plus récent
    latest_file = json_files[0]
    logger.info(f"🔍 Test avec le fichier le plus récent: {latest_file.name}")
    logger.info(f"   Taille: {latest_file.stat().st_size} bytes")
    logger.info(f"   Modifié: {latest_file.stat().st_mtime}")
    
    async with AsyncSessionLocal() as db:
        try:
            result = await ParserService.parse_and_validate_json(db, latest_file)
            logger.info(f"✅ Fichier traité avec succès!")
            logger.info(f"   AO ID: {result.get('id', 'N/A')}")
            logger.info(f"   Numéro AO: {result.get('numero_ao', 'N/A')}")
        except Exception as e:
            logger.error(f"❌ Erreur lors du traitement: {e}", exc_info=True)
    
    await close_db()


async def main():
    """Point d'entrée principal."""
    import argparse
    
    parser = argparse.ArgumentParser(description="Diagnostic du watchdog")
    parser.add_argument(
        "--mode",
        choices=["watch", "test-file"],
        default="watch",
        help="Mode de test"
    )
    
    args = parser.parse_args()
    
    if args.mode == "watch":
        await test_watchdog()
    elif args.mode == "test-file":
        await test_existing_files()


if __name__ == "__main__":
    asyncio.run(main())
