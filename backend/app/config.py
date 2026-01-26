"""Configuration centralisée de l'application."""
from functools import lru_cache
from pathlib import Path
from typing import List, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration globale de l'application."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False
    )
    
    # Application
    app_name: str = "AO Backend System"
    app_version: str = "1.0.0"
    environment: str = "development"
    
    # API
    api_v1_prefix: str = "/api/v1"
    cors_origins: List[str] = Field(default_factory=lambda: ["http://localhost:3000", "http://localhost:5173", "http://localhost:5174"])
    
    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        """Parse CORS origins depuis string JSON ou liste."""
        if isinstance(v, str):
            import json
            return json.loads(v)
        return v
    
    # Database
    database_url: str = "postgresql+asyncpg://postgres:password@localhost:5432/ao_system"
    database_pool_size: int = 20
    database_max_overflow: int = 10
    
    # Filesystem
    input_dir: Path = Field(default=Path("../agent/data/input"))
    output_dir: Path = Field(default=Path("../agent/data/output"))
    ocr_dir: Path = Field(default=Path("../agent/data/ocr"))
    archive_dir: Path = Field(default=Path("../agent/data/archive"))
    temp_dir: Path = Field(default=Path("../agent/data/temp"))
    upload_dir: Path = Field(default=Path("../agent/data/upload"))
    
    @field_validator("input_dir", "output_dir", "ocr_dir", "archive_dir", "temp_dir", "upload_dir", mode="before")
    @classmethod
    def create_dirs(cls, v):
        """Crée les dossiers s'ils n'existent pas."""
        path = Path(v) if isinstance(v, str) else v
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    # Upload Configuration
    max_file_size: int = 52428800  # 50MB
    max_files_per_ao: int = 10
    allowed_extensions: List[str] = Field(default_factory=lambda: [
        ".pdf", ".zip", ".doc", ".docx", ".xls", ".xlsx"
    ])
    allowed_mime_types: List[str] = Field(default_factory=lambda: [
        "application/pdf",
        "application/zip",
        "application/x-zip-compressed",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
    ])
    
    @field_validator("allowed_extensions", "allowed_mime_types", mode="before")
    @classmethod
    def parse_list_config(cls, v):
        """Parse listes depuis string JSON."""
        if isinstance(v, str):
            import json
            return json.loads(v)
        return v
    
    # Watchdog Configuration
    watchdog_enabled: bool = True
    file_stability_delay: int = 2  # secondes
    parsing_timeout: int = 300  # 5 minutes
    max_processing_time: int = 600  # 10 minutes
    polling_interval: int = 30  # secondes
    
    # Logging
    log_level: str = "INFO"
    log_format: str = "json"
    log_file: Path = Field(default=Path("logs/app.log"))
    
    @field_validator("log_file", mode="before")
    @classmethod
    def create_log_dir(cls, v):
        """Crée le dossier logs."""
        path = Path(v) if isinstance(v, str) else v
        path.parent.mkdir(parents=True, exist_ok=True)
        return path
    
    # Security
    secret_key: str = "change-me-in-production"
    rate_limit_per_minute: int = 100
    enable_antivirus_scan: bool = False
    
    # Google OAuth2
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8000/api/v1/auth/google/callback"
    frontend_url: str = "http://localhost:3000"
    
    # JWT Configuration
    jwt_secret_key: str = "change-me-in-production-jwt-secret"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=30, validation_alias="ACCESS_TOKEN_EXPIRE_MINUTES")  # 30 minutes (sécurité optimale)
    # refresh_token_expire_days supprimé (désactivation du refresh token)
    
    # Access Control
    allowed_domains: Optional[List[str]] = Field(default=None)  # ex: ["monentreprise.com"]
    allowed_emails: Optional[List[str]] = Field(default=None)    # ex: ["admin@exemple.com"]
    
    @field_validator("allowed_domains", "allowed_emails", mode="before")
    @classmethod
    def parse_allowed_lists(cls, v):
        """Parse listes depuis string JSON ou CSV."""
        if v is None or v == "":
            return []
        if isinstance(v, str):
            # Si chaîne vide, retourner liste vide
            if not v.strip():
                return []
            if v.startswith("["):
                import json
                return json.loads(v)
            return [item.strip() for item in v.split(",") if item.strip()]
        return v if v is not None else []
    
    # SMTP Email Configuration
    smtp_enabled: bool = False
    smtp_host: Optional[str] = None
    smtp_port: int = 587
    smtp_username: Optional[str] = None
    smtp_password: Optional[str] = None
    smtp_use_tls: bool = True
    smtp_from_email: Optional[str] = None
    smtp_from_name: Optional[str] = None
    
    # Monitoring
    enable_metrics: bool = True
    metrics_port: int = 9090
    
    # Retry Configuration
    max_retry_attempts: int = 3
    retry_backoff_seconds: int = 5
    
    # Timeouts
    db_query_timeout: int = 30
    http_client_timeout: int = 10
    
    @property
    def is_development(self) -> bool:
        """Vérifie si l'environnement est dev."""
        return self.environment.lower() == "development"
    
    @property
    def is_production(self) -> bool:
        """Vérifie si l'environnement est prod."""
        return self.environment.lower() == "production"


@lru_cache()
def get_settings() -> Settings:
    """Retourne l'instance singleton des settings."""
    return Settings()


# Instance globale
settings = get_settings()
