"""Service de gestion des Appels d'Offres."""
import logging
from typing import Optional, List
from datetime import datetime
from pathlib import Path
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import AppelOffre, Document, ExtractionOCR, DonneesMetier, AuditLog
from app.schemas import (
    AppelOffreCreate,
    AppelOffreUpdate,
    AOStatus,
)
from app.core.exceptions import AONotFoundException, AOAlreadyExistsException

logger = logging.getLogger(__name__)


class AOService:
    """Service pour gérer les opérations sur les Appels d'Offres."""
    
    @staticmethod
    async def create_ao(
        db: AsyncSession,
        ao_data: AppelOffreCreate,
        input_path: str,
        ao_id: Optional[str] = None
    ) -> AppelOffre:
        """
        Crée un nouvel Appel d'Offre.
        
        Args:
            db: Session de base de données
            ao_data: Données de création
            input_path: Chemin du dossier input
            ao_id: ID personnalisé (optionnel)
        
        Returns:
            AppelOffre créé
        
        Raises:
            AOAlreadyExistsException: Si l'AO existe déjà
        """
        from uuid import uuid4
        
        # Vérifier si input_path existe déjà
        stmt = select(AppelOffre).where(AppelOffre.input_path == input_path)
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()
        
        if existing:
            raise AOAlreadyExistsException(f"AO with input_path {input_path} already exists")
        
        # Créer l'AO
        ao = AppelOffre(
            id=ao_id or str(uuid4()),
            input_path=input_path,
            status=AOStatus.UPLOADED.value,
            uploaded_by=ao_data.uploaded_by,
            upload_ip=ao_data.upload_ip,
            processing_started_at=datetime.utcnow(),  # Démarre immédiatement
        )
        
        db.add(ao)
        await db.flush()
        
        # Log audit
        await AOService.create_audit_log(
            db=db,
            ao_id=ao.id,
            action="ao.created",
            status_after=AOStatus.UPLOADED.value,
            details={"input_path": input_path}
        )
        
        logger.info(f"AO created: {ao.id}, input_path: {input_path}")
        return ao
    
    @staticmethod
    async def create_ao_from_json_detection(
        db: AsyncSession,
        ao_id: str,
        json_path: Path
    ) -> AppelOffre:
        """
        Crée un AO automatiquement lors de la détection d'un fichier JSON par le watchdog.
        
        Args:
            db: Session de base de données
            ao_id: ID de l'AO (extrait du nom du fichier)
            json_path: Chemin du fichier JSON
        
        Returns:
            AppelOffre créé
        """
        from app.config import settings
        
        # Déterminer le chemin input correspondant
        # Le fichier JSON est dans data/output, les PDFs sont dans data/input
        input_path = settings.input_dir / f"ao_{ao_id}"
        
        # Vérifier si l'AO existe déjà
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()
        
        if existing:
            logger.warning(f"AO already exists: {ao_id}")
            return existing
        
        # Créer l'AO
        ao = AppelOffre(
            id=ao_id,
            input_path=str(input_path),
            status=AOStatus.PROCESSING.value,
            processing_started_at=datetime.utcnow(),
            uploaded_by="system_watchdog",
        )
        
        db.add(ao)
        await db.flush()
        
        # Log audit
        await AOService.create_audit_log(
            db=db,
            ao_id=ao.id,
            action="ao.auto_created_from_json",
            status_after=AOStatus.PROCESSING.value,
            details={"json_path": str(json_path), "auto_created": True}
        )
        
        logger.info(f"AO auto-created from JSON detection: {ao.id}")
        return ao
    
    @staticmethod
    async def get_ao_by_id(
        db: AsyncSession,
        ao_id: str,
        load_relations: bool = False
    ) -> AppelOffre:
        """
        Récupère un AO par son ID.
        
        Args:
            db: Session DB
            ao_id: ID de l'AO
            load_relations: Charger les relations (documents, extraction, etc.)
        
        Returns:
            AppelOffre
        
        Raises:
            AONotFoundException: Si l'AO n'existe pas
        """
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        
        if load_relations:
            stmt = stmt.options(
                selectinload(AppelOffre.documents),
                selectinload(AppelOffre.extraction),
                selectinload(AppelOffre.donnees_metier),
            )
        
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            raise AONotFoundException(f"AO {ao_id} not found")
        
        return ao
    
    @staticmethod
    async def update_ao(
        db: AsyncSession,
        ao_id: str,
        update_data: AppelOffreUpdate
    ) -> AppelOffre:
        """
        Met à jour un AO.
        
        Args:
            db: Session DB
            ao_id: ID de l'AO
            update_data: Données à mettre à jour
        
        Returns:
            AppelOffre mis à jour
        """
        ao = await AOService.get_ao_by_id(db, ao_id)
        
        status_before = ao.status
        
        # Appliquer les modifications
        for field, value in update_data.model_dump(exclude_unset=True).items():
            setattr(ao, field, value)
        
        await db.flush()
        
        # Log audit si changement de statut
        if update_data.status and update_data.status.value != status_before:
            await AOService.create_audit_log(
                db=db,
                ao_id=ao.id,
                action=f"ao.status_changed",
                status_before=status_before,
                status_after=update_data.status.value,
            )
        
        logger.info(f"AO updated: {ao.id}, status: {ao.status}")
        return ao
    
    @staticmethod
    async def list_aos(
        db: AsyncSession,
        status: Optional[str] = None,
        skip: int = 0,
        limit: int = 100
    ) -> tuple[List[AppelOffre], int]:
        """
        Liste les AOs avec pagination et filtres.
        
        Args:
            db: Session DB
            status: Filtrer par statut (optionnel)
            skip: Offset pagination
            limit: Limite pagination
        
        Returns:
            Tuple (liste AOs, total)
        """
        # Query de base
        stmt = select(AppelOffre).order_by(desc(AppelOffre.created_at))
        
        # Filtre par statut
        if status:
            stmt = stmt.where(AppelOffre.status == status)
        
        # Count total
        count_stmt = select(func.count()).select_from(AppelOffre)
        if status:
            count_stmt = count_stmt.where(AppelOffre.status == status)
        
        total_result = await db.execute(count_stmt)
        total = total_result.scalar()
        
        # Pagination
        stmt = stmt.offset(skip).limit(limit)
        
        result = await db.execute(stmt)
        aos = result.scalars().all()
        
        return list(aos), total
    
    @staticmethod
    async def update_status(
        db: AsyncSession,
        ao_id: str,
        new_status: AOStatus,
        error_message: Optional[str] = None,
        error_type: Optional[str] = None
    ) -> AppelOffre:
        """
        Met à jour le statut d'un AO.
        
        Args:
            db: Session DB
            ao_id: ID de l'AO
            new_status: Nouveau statut
            error_message: Message d'erreur (optionnel)
            error_type: Type d'erreur (optionnel)
        
        Returns:
            AppelOffre mis à jour
        """
        ao = await AOService.get_ao_by_id(db, ao_id)
        
        status_before = ao.status
        ao.status = new_status.value
        
        if new_status == AOStatus.COMPLETED:
            ao.processing_completed_at = datetime.utcnow()
            if ao.processing_started_at:
                # Convertir en naive datetime pour comparaison
                started = ao.processing_started_at.replace(tzinfo=None) if ao.processing_started_at.tzinfo else ao.processing_started_at
                duration = (ao.processing_completed_at - started).total_seconds()
                ao.processing_duration_ms = int(duration * 1000)
        
        if error_message:
            ao.error_message = error_message
            ao.error_type = error_type
            ao.retry_count += 1
        
        await db.flush()
        
        # Log audit
        await AOService.create_audit_log(
            db=db,
            ao_id=ao.id,
            action=f"ao.status_changed.{new_status.value}",
            status_before=status_before,
            status_after=new_status.value,
            error_message=error_message,
        )
        
        logger.info(f"AO status updated: {ao.id}, {status_before} -> {new_status.value}")
        return ao
    
    @staticmethod
    async def create_audit_log(
        db: AsyncSession,
        ao_id: str,
        action: str,
        status_before: Optional[str] = None,
        status_after: Optional[str] = None,
        details: Optional[dict] = None,
        error_message: Optional[str] = None,
        duration_ms: Optional[int] = None
    ) -> AuditLog:
        """Crée un log d'audit."""
        log = AuditLog(
            appel_offre_id=ao_id,
            action=action,
            status_before=status_before,
            status_after=status_after,
            details=details,
            error_message=error_message,
            duration_ms=duration_ms,
        )
        
        db.add(log)
        await db.flush()
        
        return log
