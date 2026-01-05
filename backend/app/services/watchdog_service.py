"""Service Watchdog - Détection temps réel des fichiers output du watcher OCR."""
import asyncio
import logging
import time
from pathlib import Path
from typing import Callable, Optional
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler, FileCreatedEvent

from app.config import settings

logger = logging.getLogger(__name__)


class OutputFileHandler(FileSystemEventHandler):
    """
    Handler pour détecter les nouveaux fichiers JSON dans output/.
    
    Cette classe écoute les événements filesystem et déclenche
    le parsing automatique des JSON générés par le watcher OCR-IA.
    """
    
    def __init__(self, callback: Callable[[Path], None], loop: asyncio.AbstractEventLoop = None):
        """
        Initialise le handler.
        
        Args:
            callback: Fonction à appeler lors de la détection d'un fichier
                     Signature: async def callback(file_path: Path) -> None
            loop: Boucle d'événements asyncio à utiliser
        """
        super().__init__()
        self.callback = callback
        self.processing_files = set()  # Évite traitement double
        self.loop = loop
    
    def on_created(self, event):
        """
        Déclenché lors de la création d'un fichier.
        
        Args:
            event: Événement filesystem
        """
        # Ignorer dossiers
        if event.is_directory:
            return
        
        file_path = Path(event.src_path)
        
        # Filtrer uniquement les fichiers JSON
        if file_path.suffix.lower() != '.json':
            return
        
        # Vérifier pattern ao_*.json
        if not file_path.name.startswith('ao_'):
            return
        
        # Éviter traitement double
        if str(file_path) in self.processing_files:
            logger.debug(f"File already being processed: {file_path.name}")
            return
        
        self.processing_files.add(str(file_path))
        
        logger.info(f"🔔 New output file detected: {file_path.name}")
        
        # Exécuter la coroutine dans la boucle principale (depuis un thread séparé)
        if self.loop and self.loop.is_running():
            asyncio.run_coroutine_threadsafe(
                self._process_file_when_stable(file_path),
                self.loop
            )
        else:
            logger.warning("No event loop available, skipping file processing")
    
    async def _process_file_when_stable(self, file_path: Path):
        """
        Attend que le fichier soit stable puis déclenche le callback.
        
        Args:
            file_path: Chemin du fichier
        """
        try:
            # Attendre que le fichier soit complètement écrit
            await self._wait_for_stable_file(file_path)
            
            # Vérifier que le fichier existe toujours
            if not file_path.exists():
                logger.warning(f"File disappeared: {file_path.name}")
                return
            
            # Vérifier que le fichier n'est pas vide
            if file_path.stat().st_size == 0:
                logger.warning(f"File is empty: {file_path.name}")
                return
            
            logger.info(f"✅ File stable, triggering parsing: {file_path.name}")
            
            # Déclencher le callback
            await self.callback(file_path)
            
        except Exception as e:
            logger.error(f"Error processing file {file_path.name}: {e}", exc_info=True)
        
        finally:
            # Retirer du set de traitement
            self.processing_files.discard(str(file_path))
    
    async def _wait_for_stable_file(self, file_path: Path, max_attempts: int = 10):
        """
        Attend que la taille du fichier soit stable.
        
        Args:
            file_path: Chemin du fichier
            max_attempts: Nombre max de tentatives
        
        Raises:
            TimeoutError: Si le fichier n'est jamais stable
        """
        previous_size = -1
        stable_count = 0
        
        for attempt in range(max_attempts):
            await asyncio.sleep(settings.file_stability_delay)
            
            if not file_path.exists():
                raise FileNotFoundError(f"File disappeared: {file_path}")
            
            current_size = file_path.stat().st_size
            
            if current_size == previous_size:
                stable_count += 1
                if stable_count >= 2:  # 2 vérifications consécutives identiques
                    logger.debug(
                        f"File stable: {file_path.name}, "
                        f"size: {current_size} bytes"
                    )
                    return
            else:
                stable_count = 0
                previous_size = current_size
        
        raise TimeoutError(
            f"File {file_path.name} never stabilized after {max_attempts} attempts"
        )


class WatchdogService:
    """
    Service de surveillance du dossier output/.
    
    Démarre un observer Watchdog qui surveille en temps réel
    la création de nouveaux fichiers JSON par le watcher OCR-IA.
    """
    
    def __init__(self, callback: Callable[[Path], None]):
        """
        Initialise le service Watchdog.
        
        Args:
            callback: Fonction asynchrone à appeler lors détection fichier
        """
        self.callback = callback
        self.observer: Optional[Observer] = None
        self.is_running = False
        self.output_dir = settings.output_dir
    
    def start(self, loop: asyncio.AbstractEventLoop = None):
        """Démarre la surveillance Watchdog.
        
        Args:
            loop: Boucle d'événements asyncio à utiliser pour les callbacks
        """
        if self.is_running:
            logger.warning("Watchdog already running")
            return
        
        if not settings.watchdog_enabled:
            logger.warning("Watchdog disabled in settings")
            return
        
        # Créer le dossier output s'il n'existe pas
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        # Créer et démarrer l'observer avec la boucle d'événements
        event_handler = OutputFileHandler(callback=self.callback, loop=loop)
        self.observer = Observer()
        self.observer.schedule(
            event_handler,
            path=str(self.output_dir),
            recursive=False
        )
        
        self.observer.start()
        self.is_running = True
        
        logger.info(
            f"🚀 Watchdog started - Monitoring: {self.output_dir}"
        )
    
    def stop(self):
        """Arrête la surveillance Watchdog."""
        if not self.is_running or not self.observer:
            return
        
        self.observer.stop()
        self.observer.join(timeout=5)
        self.is_running = False
        
        logger.info("⏹️ Watchdog stopped")
    
    def is_alive(self) -> bool:
        """Vérifie si le Watchdog est actif."""
        return self.is_running and (
            self.observer is not None and self.observer.is_alive()
        )


class PollingService:
    """
    Service de polling alternatif (fallback pour systèmes sans inotify).
    
    Scanne périodiquement le dossier output/ pour détecter nouveaux fichiers.
    Utilisé sur Windows ou NFS où Watchdog peut être moins fiable.
    """
    
    def __init__(self, callback: Callable[[Path], None]):
        """
        Initialise le service de polling.
        
        Args:
            callback: Fonction à appeler lors détection fichier
        """
        self.callback = callback
        self.output_dir = settings.output_dir
        self.processed_files = set()
        self.is_running = False
        self.task: Optional[asyncio.Task] = None
    
    async def start(self):
        """Démarre le polling."""
        if self.is_running:
            logger.warning("Polling already running")
            return
        
        self.is_running = True
        self.task = asyncio.create_task(self._poll_loop())
        
        logger.info(
            f"🔄 Polling started - Interval: {settings.polling_interval}s, "
            f"Directory: {self.output_dir}"
        )
    
    async def stop(self):
        """Arrête le polling."""
        self.is_running = False
        
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        
        logger.info("⏹️ Polling stopped")
    
    async def _poll_loop(self):
        """Boucle de polling."""
        while self.is_running:
            try:
                await self._scan_output_directory()
                await asyncio.sleep(settings.polling_interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error in polling loop: {e}", exc_info=True)
                await asyncio.sleep(5)  # Attendre avant retry
    
    async def _scan_output_directory(self):
        """Scanne le dossier output/ pour nouveaux fichiers."""
        if not self.output_dir.exists():
            return
        
        for file_path in self.output_dir.glob("ao_*.json"):
            file_key = str(file_path)
            
            # Déjà traité
            if file_key in self.processed_files:
                continue
            
            # Vérifier que fichier est stable
            try:
                stat = file_path.stat()
                if stat.st_size == 0:
                    continue
                
                # Vérifier temps de modification (éviter fichiers en cours d'écriture)
                age = time.time() - stat.st_mtime
                if age < settings.file_stability_delay:
                    continue
                
                # Marquer comme traité
                self.processed_files.add(file_key)
                
                logger.info(f"📄 New file detected (polling): {file_path.name}")
                
                # Déclencher callback
                await self.callback(file_path)
                
            except Exception as e:
                logger.error(f"Error processing {file_path.name}: {e}")
