"""Endpoints de health check."""
import logging
from fastapi import APIRouter, Depends, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from pathlib import Path

from app.database import get_db
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Health"])


@router.get("/health", status_code=status.HTTP_200_OK)
async def health_check():
    """
    Health check global du système.
    
    Returns:
        État global de santé
    """
    return {
        "status": "healthy",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
    }


@router.get("/health/db", status_code=status.HTTP_200_OK)
async def health_check_db(db: AsyncSession = Depends(get_db)):
    """
    Health check de la base de données PostgreSQL.
    
    Returns:
        État de la connexion DB
    """
    try:
        # Simple query pour tester connexion
        result = await db.execute(text("SELECT 1"))
        result.scalar()
        
        return {
            "status": "healthy",
            "database": "postgresql",
            "connection": "ok"
        }
    
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        return {
            "status": "unhealthy",
            "database": "postgresql",
            "connection": "failed",
            "error": str(e)
        }


@router.get("/health/filesystem", status_code=status.HTTP_200_OK)
async def health_check_filesystem():
    """
    Health check du système de fichiers.
    
    Vérifie que les dossiers input/ et output/ sont accessibles.
    
    Returns:
        État des dossiers critiques
    """
    checks = {}
    
    # Vérifier input_dir
    try:
        input_exists = settings.input_dir.exists()
        input_writable = settings.input_dir.is_dir()
        
        checks["input_dir"] = {
            "path": str(settings.input_dir),
            "exists": input_exists,
            "writable": input_writable,
            "status": "ok" if (input_exists and input_writable) else "error"
        }
    except Exception as e:
        checks["input_dir"] = {
            "path": str(settings.input_dir),
            "status": "error",
            "error": str(e)
        }
    
    # Vérifier output_dir
    try:
        output_exists = settings.output_dir.exists()
        output_readable = settings.output_dir.is_dir()
        
        checks["output_dir"] = {
            "path": str(settings.output_dir),
            "exists": output_exists,
            "readable": output_readable,
            "status": "ok" if (output_exists and output_readable) else "error"
        }
    except Exception as e:
        checks["output_dir"] = {
            "path": str(settings.output_dir),
            "status": "error",
            "error": str(e)
        }
    
    # Déterminer statut global
    all_ok = all(
        check.get("status") == "ok"
        for check in checks.values()
    )
    
    return {
        "status": "healthy" if all_ok else "degraded",
        "checks": checks
    }


@router.get("/health/watchdog", status_code=status.HTTP_200_OK)
async def health_check_watchdog():
    """
    Health check du service Watchdog.
    
    Returns:
        État du Watchdog
    """
    from app.main import watchdog_service
    
    if not settings.watchdog_enabled:
        return {
            "status": "disabled",
            "enabled": False
        }
    
    if watchdog_service is None:
        return {
            "status": "not_started",
            "enabled": True,
            "running": False
        }
    
    is_alive = watchdog_service.is_alive()
    
    return {
        "status": "healthy" if is_alive else "unhealthy",
        "enabled": True,
        "running": is_alive,
        "output_dir": str(settings.output_dir)
    }
