"""Configuration du logging structuré avec structlog."""
import logging
import sys
from pathlib import Path
import structlog
from structlog.types import Processor

from app.config import settings


def setup_logging():
    """Configure le logging structuré de l'application."""
    
    # Processeurs structlog
    processors: list[Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
    ]
    
    # Format JSON en production, console en dev
    if settings.log_format == "json":
        processors.append(structlog.processors.JSONRenderer())
    else:
        processors.append(structlog.dev.ConsoleRenderer())
    
    # Configuration structlog
    structlog.configure(
        processors=processors,
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )
    
    # Configuration logging standard
    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=getattr(logging, settings.log_level.upper()),
    )
    
    # Handler fichier
    if settings.log_file:
        file_handler = logging.FileHandler(settings.log_file, encoding="utf-8")
        file_handler.setLevel(logging.INFO)
        logging.getLogger().addHandler(file_handler)
    
    logger = structlog.get_logger()
    logger.info(
        "Logging configured",
        level=settings.log_level,
        format=settings.log_format,
        log_file=str(settings.log_file) if settings.log_file else None,
    )


def get_logger(name: str = None):
    """
    Retourne un logger structlog.
    
    Args:
        name: Nom du logger (optionnel)
    
    Returns:
        Logger structlog
    """
    return structlog.get_logger(name)
