"""Point d'entrée principal FastAPI."""
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from app.config import settings
from app.database import init_db, close_db, get_db
from app.core.logging import setup_logging
from app.core.exceptions import (
    AONotFoundException,
    AOAlreadyExistsException,
    FileValidationException,
    FileSizeException,
    FileTypeException,
    JSONParsingException,
)

# Import des routers API
from app.api.v1 import ao, health, appels_offres, auth, admin, my_permissions

# Import du service Watchdog
from app.services.watchdog_service import WatchdogService
from app.services.parser_service import ParserService

logger = logging.getLogger(__name__)

# Rate limiter
limiter = Limiter(key_func=get_remote_address)


# Watchdog global
watchdog_service: WatchdogService = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gère le cycle de vie de l'application (startup/shutdown)."""
    # Startup
    logger.info("🚀 Starting AO Backend System...")
    
    # Configuration logging
    setup_logging()
    
    # Initialiser DB
    await init_db()
    logger.info("✅ Database initialized")
    
    # Démarrer Watchdog
    global watchdog_service
    
    async def on_file_detected(json_path):
        """Callback appelé par Watchdog lors détection fichier."""
        from app.database import AsyncSessionLocal
        
        async with AsyncSessionLocal() as db:
            await ParserService.parse_and_validate_json(db, json_path)
    
    if settings.watchdog_enabled:
        watchdog_service = WatchdogService(callback=on_file_detected)
        # Passer la boucle d'événements actuelle au Watchdog
        loop = asyncio.get_running_loop()
        watchdog_service.start(loop=loop)
        logger.info("✅ Watchdog service started")
    
    logger.info(f"🎉 Application ready - Environment: {settings.environment}")
    
    yield
    
    # Shutdown
    logger.info("🛑 Shutting down...")
    
    # Arrêter Watchdog
    if watchdog_service:
        watchdog_service.stop()
        logger.info("✅ Watchdog stopped")
    
    # Fermer DB
    await close_db()
    logger.info("✅ Database closed")
    
    logger.info("👋 Shutdown complete")


# Créer l'application FastAPI
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Backend FastAPI pour gestion d'Appels d'Offres avec OCR-IA",
    lifespan=lifespan,
)

# Rate limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Middleware de sécurité - Headers HTTP
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Ajoute les headers de sécurité à toutes les réponses."""
    response = await call_next(request)
    
    # Protection contre le sniffing de type MIME
    response.headers["X-Content-Type-Options"] = "nosniff"
    
    # Protection contre le clickjacking
    response.headers["X-Frame-Options"] = "DENY"
    
    # Protection XSS (pour les anciens navigateurs)
    response.headers["X-XSS-Protection"] = "1; mode=block"
    
    # HSTS (si HTTPS activé en production)
    if settings.environment == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    
    return response


# Exception handlers
@app.exception_handler(AONotFoundException)
async def ao_not_found_handler(request: Request, exc: AONotFoundException):
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={"error": "AO not found", "detail": str(exc)}
    )


@app.exception_handler(AOAlreadyExistsException)
async def ao_already_exists_handler(request: Request, exc: AOAlreadyExistsException):
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"error": "AO already exists", "detail": str(exc)}
    )


@app.exception_handler(FileSizeException)
async def file_size_handler(request: Request, exc: FileSizeException):
    return JSONResponse(
        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        content={"error": "File too large", "detail": str(exc)}
    )


@app.exception_handler(FileTypeException)
async def file_type_handler(request: Request, exc: FileTypeException):
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"error": "Invalid file type", "detail": str(exc)}
    )


@app.exception_handler(FileValidationException)
async def file_validation_handler(request: Request, exc: FileValidationException):
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"error": "File validation error", "detail": str(exc)}
    )


@app.exception_handler(JSONParsingException)
async def json_parsing_handler(request: Request, exc: JSONParsingException):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"error": "JSON parsing error", "detail": str(exc)}
    )


# Inclure les routers
app.include_router(ao.router, prefix=settings.api_v1_prefix)
app.include_router(health.router)
app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(admin.router, prefix=settings.api_v1_prefix)
app.include_router(my_permissions.router, prefix=settings.api_v1_prefix)
# API Frontend compatible (prefix /api/v1)
app.include_router(appels_offres.router, prefix=settings.api_v1_prefix)
# API Documents pour gestion des enveloppes
from app.api.v1 import documents
app.include_router(documents.router, prefix=settings.api_v1_prefix)


# Health endpoint pour le frontend sous /api/health
@app.get("/api/health")
async def api_health():
    """Health check pour le frontend."""
    from datetime import datetime
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "version": settings.app_version,
    }


# Root endpoint
@app.get("/")
async def root():
    """Endpoint racine."""
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "status": "running",
        "environment": settings.environment,
        "watchdog_enabled": settings.watchdog_enabled,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.is_development,
    )
