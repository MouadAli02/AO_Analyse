"""Endpoints API compatibles avec le frontend pour les Appels d'Offres."""
import logging
from typing import List, Optional, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, and_
from sqlalchemy.orm.attributes import flag_modified
from pydantic import BaseModel, Field
from enum import Enum

from app.database import get_db
from app.models import AppelOffre
from app.models.user import User
from app.services.ao_service import AOService
from app.services.upload_service import UploadService
from app.services.permission_service import PermissionService
from app.config import settings
from app.core.dependencies import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/appels-offres", tags=["Appels d'Offres Frontend"])


# === Schémas pour le frontend ===

class FrontendStatus(str, Enum):
    """Statuts utilisés par le frontend."""
    Nouveau = "Nouveau"
    EN_PREPARATION = "en_cours"
    DEPOSE = "depose"
    ATTRIBUE = "attribue"
    GAGNE = "gagne"
    NON_ATTRIBUE = "Non Attribué"


class AppelOffreFrontend(BaseModel):
    """Schéma compatible avec le frontend."""
    id: str
    title: str = ""
    client: Optional[str] = None
    numero_ao: Optional[str] = None  # snake_case pour compatibilité
    numeroAo: Optional[str] = None  # camelCase alias
    dateLimiteDepot: Optional[str] = None
    date_limite_depot: Optional[str] = None  # alias
    budget: Optional[str] = None
    status: str = "Nouveau"
    jsonData: Optional[Any] = None
    json_data: Optional[Any] = None  # alias
    notes: str = ""
    createdAt: str
    created_at: Optional[str] = None  # alias
    updatedAt: str
    updated_at: Optional[str] = None  # alias

    model_config = {"from_attributes": True}


class AppelOffreCreateFrontend(BaseModel):
    """Schéma de création depuis le frontend."""
    title: Optional[str] = None
    client: Optional[str] = None
    numero_ao: Optional[str] = None
    date_limite_depot: Optional[str] = None
    budget: Optional[str] = None
    status: Optional[str] = "Nouveau"
    json_data: Optional[Any] = None
    jsonData: Optional[Any] = None
    notes: Optional[str] = ""


class AppelOffreUpdateFrontend(BaseModel):
    """Schéma de mise à jour depuis le frontend."""
    title: Optional[str] = None
    client: Optional[str] = None
    numero_ao: Optional[str] = None
    date_limite_depot: Optional[str] = None
    budget: Optional[str] = None
    status: Optional[str] = None
    json_data: Optional[Any] = None
    jsonData: Optional[Any] = None
    notes: Optional[str] = None


class StatusUpdate(BaseModel):
    """Schéma pour mise à jour du statut."""
    status: str


class ApiResponse(BaseModel):
    """Réponse API standardisée."""
    data: Optional[Any] = None
    error: Optional[dict] = None


# === Helpers ===

# Statuts métier valides pour le frontend
VALID_BUSINESS_STATUSES = {'Nouveau', 'en_cours', 'depose', 'Attribué', 'gagne', 'Non Attribué'}


async def check_write_permission(db: AsyncSession, user: User, ao_id: str):
    """Vérifie si l'utilisateur peut modifier l'AO."""
    # Les admins ont tous les droits
    if user.role == "admin":
        return
    
    # Vérifier les permissions de l'utilisateur sur cet AO (requête async)
    from app.models.ao_user_permission import AOUserPermission
    from sqlalchemy import and_
    
    stmt = select(AOUserPermission).where(
        and_(
            AOUserPermission.user_id == user.id,
            AOUserPermission.ao_id == ao_id
        )
    )
    result = await db.execute(stmt)
    # Cette fonction est remplacée par check_permission
    # Garder pour compatibilité legacy si nécessaire
    await check_permission(db, user, ao_id, require_edit=True)


async def check_permission(db: AsyncSession, user: User, ao_id: str, require_edit: bool = False):
    """
    Vérifie si l'utilisateur a accès à un AO.
    
    Args:
        db: Session de base de données
        user: Utilisateur actuel
        ao_id: ID de l'AO
        require_edit: Si True, vérifie que l'utilisateur peut modifier (can_edit)
                     Si False, vérifie uniquement l'accès en lecture (can_view)
    """
    # Les admins ont tous les droits
    if user.role == "admin":
        return
    
    # Récupérer la permission
    from app.models.ao_user_permission import AOUserPermission
    
    stmt = select(AOUserPermission).where(
        AOUserPermission.user_id == user.id,
        AOUserPermission.ao_id == ao_id
    )
    result = await db.execute(stmt)
    permission = result.scalar_one_or_none()
    
    if not permission:
        raise HTTPException(
            status_code=403,
            detail="Vous n'avez pas accès à cet appel d'offre"
        )
    
    # Vérifier le niveau de permission requis
    if require_edit:
        if not permission.can_edit:
            raise HTTPException(
                status_code=403,
                detail="Vous n'avez pas la permission de modifier cet appel d'offre"
            )
    else:
        if not permission.can_view:
            raise HTTPException(
                status_code=403,
                detail="Vous n'avez pas accès à cet appel d'offre"
            )


# Mapping des statuts obsolètes/invalides vers les statuts valides
STATUS_MAPPING = {
    'en_evaluation': 'attribue',  # en_evaluation -> attribué
    'en_preparation': 'en_cours',     # en_preparation -> en_cours
    'soumis': 'depose',               # soumis -> depose
    'en_analyse': 'attribue',     # en_analyse -> attribué
    'abandonne': 'Non Attribué',             # abandonne -> Non Attribué
    'uploaded': 'Nouveau',          # statut technique -> Nouveau
    'processing': 'Nouveau',        # statut technique -> Nouveau
    'completed': 'en_cours',          # statut technique -> en_cours (traitement terminé, prêt à travailler)
    'failed': 'echoué',            # statut technique -> Nouveau
    'timeout': 'echoué',           # statut technique -> Nouveau
}


def normalize_business_status(status: str) -> str:
    """Normalise un statut vers un statut valide pour le frontend."""
    if not status:
        return 'Nouveau'
    # Accept exact match first
    if status in VALID_BUSINESS_STATUSES:
        return status
    # Accept lower-case match for legacy
    for valid in VALID_BUSINESS_STATUSES:
        if status.lower() == valid.lower():
            return valid
    # Mapper les statuts obsolètes
    mapped = STATUS_MAPPING.get(status.lower(), None)
    if mapped:
        # Try to match mapped value to valid statuses
        for valid in VALID_BUSINESS_STATUSES:
            if mapped.lower() == valid.lower():
                return valid
        return mapped
    return 'Nouveau'


def map_status_backend_to_frontend(backend_status: str) -> str:
    """Mappe les statuts backend vers frontend (DEPRECATED - utiliser business_status directement)."""
    return normalize_business_status(backend_status)


def map_status_frontend_to_backend(frontend_status: str) -> str:
    """Mappe les statuts frontend vers backend (DEPRECATED - utiliser business_status directement)."""
    return frontend_status


def ao_to_frontend(ao: AppelOffre) -> dict:
    """Convertit un AppelOffre en format frontend."""
    # Extraire les données du JSON si disponible
    json_data = None
    
    if hasattr(ao, 'extraction') and ao.extraction and ao.extraction.raw_json:
        json_data = ao.extraction.raw_json
    
    if hasattr(ao, 'donnees_metier') and ao.donnees_metier:
        dm = ao.donnees_metier
        if hasattr(dm, 'json_data') and dm.json_data:
            json_data = dm.json_data
    
    # Si on a des données JSON, on retourne le format complet
    if json_data:
        # Ajouter l'id et le suivi_interne au JSON
        result = dict(json_data)
        result['id'] = ao.id
        
        # Assurer que suivi_interne existe
        if 'suivi_interne' not in result:
            result['suivi_interne'] = {}
        
        # Mettre à jour le status métier (normalisé)
        # Priorité: 1. JSON existant, 2. business_status DB, 3. status technique
        if 'status_metier' not in result['suivi_interne'] or not result['suivi_interne']['status_metier']:
            raw_status = getattr(ao, 'business_status', None) or ao.status
            result['suivi_interne']['status_metier'] = normalize_business_status(raw_status)
        else:
            # Le JSON a déjà un status_metier, on le normalise juste
            result['suivi_interne']['status_metier'] = normalize_business_status(result['suivi_interne']['status_metier'])
        
        result['status'] = ao.status  # Ajouter aussi le status technique brut
        
        # Ajouter les dates de création/modification
        result['suivi_interne']['created_at'] = ao.created_at.isoformat() if ao.created_at else datetime.utcnow().isoformat()
        result['suivi_interne']['updated_at'] = ao.updated_at.isoformat() if ao.updated_at else result['suivi_interne']['created_at']
        
        return result
    
    # Fallback: format minimal si pas de JSON
    created_at = ao.created_at.isoformat() if ao.created_at else datetime.utcnow().isoformat()
    raw_status = getattr(ao, 'business_status', None) or ao.status
    return {
        "id": ao.id,
        "informations_generales": {
            "numero_ao": ao.ao_number or f"AO-{ao.id[:8]}",
            "objet": f"AO-{ao.id[:8]}",
            "client": None,
            "dates": {
                "publication": {"date": None, "heure": None},
                "ouverture_plis": {"date": None, "heure": None}
            }
        },
        "lots": [],
        "suivi_interne": {
            "status_metier": normalize_business_status(raw_status),
            "created_at": created_at,
            "updated_at": ao.updated_at.isoformat() if ao.updated_at else created_at
        }
    }


# === Endpoints ===

@router.get("", response_model=ApiResponse)
async def list_appels_offres(
    status: Optional[str] = Query(None, description="Filtrer par statut"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Liste tous les appels d'offres au format frontend."""
    try:
        # Construire la requête
        from sqlalchemy.orm import selectinload
        stmt = select(AppelOffre).options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        ).order_by(AppelOffre.created_at.desc())
        
        if status:
            stmt = stmt.where(AppelOffre.business_status == status)
        
        result = await db.execute(stmt)
        aos = result.scalars().all()
        
        # Filtrer selon les permissions si pas admin
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            
            # Récupérer les IDs des AO accessibles
            stmt_perms = select(AOUserPermission.ao_id).where(
                and_(
                    AOUserPermission.user_id == current_user.id,
                    AOUserPermission.can_view == True
                )
            )
            result_perms = await db.execute(stmt_perms)
            accessible_ao_ids = set(result_perms.scalars().all())
            
            # Filtrer les AO
            aos = [ao for ao in aos if ao.id in accessible_ao_ids]
        
        # Convertir au format frontend
        data = [ao_to_frontend(ao) for ao in aos]
        
        return {"data": data, "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la liste des AOs: {e}")
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.get("/{ao_id}", response_model=ApiResponse)
async def get_appel_offre(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Récupère un appel d'offre par ID."""
    try:
        from sqlalchemy.orm import selectinload
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        )
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
        # Vérifier les permissions si pas admin
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            
            stmt_perm = select(AOUserPermission).where(
                and_(
                    AOUserPermission.user_id == current_user.id,
                    AOUserPermission.ao_id == ao_id,
                    AOUserPermission.can_view == True
                )
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission:
                raise HTTPException(
                    status_code=403,
                    detail="Vous n'avez pas accès à cet appel d'offre"
                )
        
        return {"data": ao_to_frontend(ao), "error": None}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur lors de la récupération de l'AO {ao_id}: {e}")
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.get("/numero/{numero_ao}", response_model=ApiResponse)
async def get_appel_offre_by_numero(
    numero_ao: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Récupère un appel d'offre par son numéro."""
    try:
        from sqlalchemy.orm import selectinload
        stmt = select(AppelOffre).where(AppelOffre.ao_number == numero_ao).options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        )
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        # Si pas trouvé par numéro, essayer par ID
        if not ao:
            stmt = select(AppelOffre).where(AppelOffre.id == numero_ao).options(
                selectinload(AppelOffre.extraction),
                selectinload(AppelOffre.donnees_metier)
            )
            result = await db.execute(stmt)
            ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
        return {"data": ao_to_frontend(ao), "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la récupération de l'AO numero {numero_ao}: {e}")
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.post("", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_appel_offre(
    ao_data: AppelOffreCreateFrontend,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Crée un nouvel appel d'offre depuis le frontend."""
    try:
        from uuid import uuid4
        
        ao_id = str(uuid4())
        input_path = str((settings.input_dir / f"ao_{ao_id}").resolve())
        
        # Créer le dossier
        from pathlib import Path
        Path(input_path).mkdir(parents=True, exist_ok=True)
        
        # Créer l'AO
        ao = AppelOffre(
            id=ao_id,
            ao_number=ao_data.numero_ao,
            status="uploaded",
            business_status=ao_data.status or "Nouveau",
            input_path=input_path,
        )
        
        db.add(ao)
        
        # Créer les données métier si json_data fourni
        json_data = ao_data.json_data or ao_data.jsonData
        if json_data:
            from app.models import DonneesMetier
            dm = DonneesMetier(
                id=str(uuid4()),
                appel_offre_id=ao_id,
                json_data=json_data,
            )
            db.add(dm)
        
        # Créer une permission complète pour le créateur (sauf si admin)
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            permission = AOUserPermission(
                id=uuid4(),
                user_id=current_user.id,
                ao_id=ao_id,
                can_view=True,
                can_edit=True,
                granted_by=current_user.id
            )
            db.add(permission)
        
        await db.commit()
        await db.refresh(ao)
        
        # Recharger avec les relations
        from sqlalchemy.orm import selectinload
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        )
        result = await db.execute(stmt)
        ao = result.scalar_one()
        
        logger.info(f"AO créé depuis frontend: {ao.id}")
        return {"data": ao_to_frontend(ao), "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la création de l'AO: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.put("/{ao_id}", response_model=ApiResponse)
async def update_appel_offre(
    ao_id: str,
    ao_data: AppelOffreUpdateFrontend,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Met à jour un appel d'offre."""
    try:
        # Vérifier que l'utilisateur a accès à cet AO
        permission = None
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            stmt_perm = select(AOUserPermission).where(
                and_(
                    AOUserPermission.user_id == current_user.id,
                    AOUserPermission.ao_id == ao_id
                )
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission:
                raise HTTPException(
                    status_code=403,
                    detail="Vous n'avez pas accès à cet appel d'offre"
                )
        
        from sqlalchemy.orm import selectinload
        # Utiliser FOR UPDATE pour verrouiller et éviter les deadlocks
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id).with_for_update().options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        )
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
        # Mettre à jour les champs simples (pas besoin de permissions spéciales)
        if ao_data.numero_ao is not None:
            ao.ao_number = ao_data.numero_ao
        if ao_data.status is not None:
            ao.status = map_status_frontend_to_backend(ao_data.status)
        if ao_data.notes is not None:
            ao.error_message = ao_data.notes
        
        # Mettre à jour json_data - Vérifier les permissions
        json_data = ao_data.json_data or ao_data.jsonData
        if json_data is not None:
            # Vérifier si l'utilisateur a le droit d'édition
            if current_user.role != "admin":
                if not permission.can_edit:
                    raise HTTPException(
                        status_code=403,
                        detail="Vous n'avez pas le droit de modifier cet appel d'offre"
                    )
            from uuid import uuid4
            from app.models import DonneesMetier
            
            if ao.donnees_metier:
                ao.donnees_metier.json_data = json_data
            else:
                dm = DonneesMetier(
                    id=str(uuid4()),
                    appel_offre_id=ao_id,
                    json_data=json_data,
                )
                db.add(dm)
        
        ao.updated_at = datetime.utcnow()
        await db.commit()
        await db.refresh(ao)
        
        # Recharger avec relations
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        )
        result = await db.execute(stmt)
        ao = result.scalar_one()
        
        logger.info(f"AO mis à jour: {ao.id}")
        return {"data": ao_to_frontend(ao), "error": None}
    except HTTPException:
        # Re-lever les HTTPException (403, 404, etc.) sans les catcher
        raise
    except Exception as e:
        logger.error(f"Erreur lors de la mise à jour de l'AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.patch("/{ao_id}/status", response_model=ApiResponse)
async def update_status(
    ao_id: str,
    status_data: StatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Met à jour uniquement le statut métier d'un appel d'offre."""
    try:
        # Vérifier les permissions (spécifique pour le changement de statut)
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            from sqlalchemy import and_
            
            stmt_perm = select(AOUserPermission).where(
                and_(
                    AOUserPermission.user_id == current_user.id,
                    AOUserPermission.ao_id == ao_id
                )
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission or not permission.can_edit:
                raise HTTPException(
                    status_code=403,
                    detail="Vous n'avez pas le droit de modifier cet appel d'offre"
                )
        
        from sqlalchemy.orm import selectinload
        # Utiliser FOR UPDATE pour verrouiller et éviter les deadlocks
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id).with_for_update().options(
            selectinload(AppelOffre.extraction),
            selectinload(AppelOffre.donnees_metier)
        )
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
        # Mettre à jour le statut métier (business_status) et non le statut technique (status)
        ao.business_status = status_data.status
        ao.updated_at = datetime.utcnow()
        
        await db.commit()
        await db.refresh(ao)
        
        logger.info(f"Statut métier AO mis à jour: {ao.id} -> {status_data.status}")
        return {"data": ao_to_frontend(ao), "error": None}
    except HTTPException:
        # Re-lever les HTTPException (403, 404, etc.) sans les catcher
        raise
    except Exception as e:
        logger.error(f"Erreur lors de la mise à jour du statut de l'AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.delete("/{ao_id}", response_model=ApiResponse)
async def delete_appel_offre(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Supprime un appel d'offre. Seuls les administrateurs peuvent supprimer des AO."""
    try:
        # Vérifier que l'utilisateur est admin
        if current_user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Seuls les administrateurs peuvent supprimer des appels d'offres"
            )
        
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
        # Supprimer explicitement les permissions liées à cet AO
        from app.models.ao_user_permission import AOUserPermission
        stmt_perms = delete(AOUserPermission).where(AOUserPermission.ao_id == ao_id)
        await db.execute(stmt_perms)
        
        # Supprimer le dossier input si existe
        from pathlib import Path
        import shutil
        if ao.input_path:
            input_dir = Path(ao.input_path)
            if input_dir.exists():
                shutil.rmtree(input_dir, ignore_errors=True)
        
        await db.delete(ao)
        await db.commit()
        
        logger.info(f"AO supprimé: {ao_id}")
        return {"data": {"id": ao_id}, "error": None}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur lors de la suppression de l'AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.get("/{ao_id}/original-documents", response_model=ApiResponse)
async def get_original_documents(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Récupère la liste des documents originaux uploadés lors de la création de l'AO (PDF, ZIP, DOC, DOCX, XLS, XLSX)."""
    try:
        from pathlib import Path
        import os
        
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
        if not ao.input_path:
            return {"data": [], "error": None}
        
        input_dir = Path(ao.input_path)
        
        # Extensions acceptées pour les documents originaux
        ACCEPTED_EXTENSIONS = ['.pdf', '.zip', '.doc', '.docx', '.xls', '.xlsx', '.csv']
        
        # Vérifier d'abord dans input_path
        if not input_dir.exists():
            # Si inexistant, chercher dans archive
            archive_path = Path(str(input_dir).replace("/input/", "/archive/").replace("\\input\\", "\\archive\\"))
            if archive_path.exists():
                input_dir = archive_path
                logger.info(f"Documents trouvés dans archive: {archive_path}")
            else:
                return {"data": [], "error": None}
        else:
            # Si input existe, vérifier s'il contient des fichiers avec les extensions acceptées
            has_files = any(
                f.is_file() and f.suffix.lower() in ACCEPTED_EXTENSIONS and f.name not in ['metadata.json', '.gitkeep']
                for f in input_dir.iterdir()
            )
            
            # Si input est vide ou ne contient pas de fichiers acceptés, chercher dans archive
            if not has_files:
                archive_path = Path(str(input_dir).replace("/input/", "/archive/").replace("\\input\\", "\\archive\\"))
                if archive_path.exists():
                    input_dir = archive_path
                    logger.info(f"Input vide, documents trouvés dans archive: {archive_path}")
                else:
                    return {"data": [], "error": None}
        
        documents = []
        for file_path in input_dir.iterdir():
            # Vérifier que c'est un fichier et qu'il a une extension acceptée
            if file_path.is_file() and file_path.suffix.lower() in ACCEPTED_EXTENSIONS:
                # Exclure metadata.json et autres fichiers système
                if file_path.name not in ['metadata.json', '.gitkeep']:
                    file_size = file_path.stat().st_size
                    # Construire l'URL pour accéder au fichier
                    file_url = f"/api/v1/appels-offres/{ao_id}/original-documents/{file_path.name}"
                    documents.append({
                        "name": file_path.name,
                        "size": file_size,
                        "url": file_url
                    })
        
        logger.info(f"Documents originaux récupérés pour AO {ao_id}: {len(documents)} fichiers")
        return {"data": documents, "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la récupération des documents originaux de l'AO {ao_id}: {e}")
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


# === Upload endpoint ===

@router.post("/upload", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def upload_pdfs(
    files: List[UploadFile] = File(...),
    publication_date: Optional[str] = Form(None),
    publication_heure: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload de fichiers (PDF, ZIP, DOC, DOCX, XLS, XLSX) et création d'un AO."""
    logger.info(f"Upload reçu - publication_date: {publication_date}, publication_heure: {publication_heure}")
    try:
        from uuid import uuid4
        from pathlib import Path
        
        # Types de fichiers acceptés
        ACCEPTED_EXTENSIONS = {'.pdf', '.zip', '.doc', '.docx', '.xls', '.xlsx', '.csv'}
        ACCEPTED_MIME_TYPES = {
            'application/pdf',
            'application/zip',
            'application/x-zip-compressed',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'text/csv',
            'application/csv',
        }
        
        # Valider les fichiers
        for file in files:
            file_ext = Path(file.filename).suffix.lower() if file.filename else ''
            content_type = file.content_type or ''
            
            if file_ext not in ACCEPTED_EXTENSIONS and content_type not in ACCEPTED_MIME_TYPES:
                return {
                    "data": None, 
                    "error": {
                        "code": "INVALID_FILE", 
                        "message": f"Le fichier {file.filename} n'est pas un format accepté (PDF, ZIP, DOC, DOCX, XLS, XLSX, CSV)"
                    }
                }
        
        ao_id = str(uuid4())
        input_path = (settings.input_dir / f"ao_{ao_id}").resolve()
        input_path.mkdir(parents=True, exist_ok=True)
        
        # Sauvegarder les fichiers
        saved_files = []
        total_size = 0
        for file in files:
            file_path = input_path / file.filename
            content = await file.read()
            total_size += len(content)
            
            with open(file_path, "wb") as f:
                f.write(content)
            saved_files.append(file.filename)
            
            logger.info(f"Fichier sauvegardé: {file.filename} ({len(content)} bytes)")
        
        # Créer l'AO
        ao = AppelOffre(
            id=ao_id,
            status="uploaded",
            business_status="Nouveau",
            input_path=str(input_path),
            total_documents=len(files),
            total_size_bytes=total_size,
        )
        
        db.add(ao)
        
        # Créer une permission complète pour l'utilisateur qui upload (sauf si admin)
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            permission = AOUserPermission(
                id=uuid4(),
                user_id=current_user.id,
                ao_id=ao_id,
                can_view=True,
                can_edit=True,
                granted_by=current_user.id
            )
            db.add(permission)
        
        await db.commit()
        await db.refresh(ao)
        
        # Sauvegarder la date de publication dans un fichier metadata
        if publication_date:
            metadata_path = input_path / "metadata.json"
            import json
            metadata = {
                "publication_date": publication_date,
                "publication_heure": publication_heure
            }
            with open(metadata_path, "w", encoding="utf-8") as f:
                json.dump(metadata, f, ensure_ascii=False, indent=2)
        
        logger.info(f"Upload réussi: AO {ao_id}, {len(files)} fichiers, {total_size} bytes, publication: {publication_date}")
        
        return {
            "data": {
                "id": ao_id,
                "files": saved_files,
                "total_size": total_size,
                "status": "uploaded",
                "publication_date": publication_date
            },
            "error": None
        }
    except Exception as e:
        logger.error(f"Erreur lors de l'upload: {e}")
        return {"data": None, "error": {"code": "UPLOAD_ERROR", "message": str(e)}}


@router.get("/{ao_id}/original-documents/{filename}")
async def download_original_document(
    ao_id: str,
    filename: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Télécharge ou prévisualise un document original (PDF, ZIP, DOC, DOCX, XLS, XLSX)."""
    try:
        from pathlib import Path
        from fastapi.responses import FileResponse
        import mimetypes
        
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao or not ao.input_path:
            raise HTTPException(status_code=404, detail="Appel d'offre non trouvé")
        
        file_path = Path(ao.input_path) / filename
        
        # Si le fichier n'existe pas dans input, chercher dans archive
        if not file_path.exists():
            archive_path = Path(str(Path(ao.input_path)).replace("/input/", "/archive/").replace("\\input\\", "\\archive\\"))
            file_path = archive_path / filename
            logger.info(f"Fichier recherché dans archive: {file_path}")
        
        if not file_path.exists() or not file_path.is_file():
            raise HTTPException(status_code=404, detail="Fichier non trouvé")
        
        # Vérifier que le fichier est bien dans un dossier autorisé (sécurité)
        file_str = str(file_path.resolve())
        if not (file_str.startswith(str(Path(ao.input_path).resolve())) or 
                "/archive/" in file_str or "\\archive\\" in file_str):
            raise HTTPException(status_code=403, detail="Accès interdit")
        
        # Déterminer le type MIME du fichier
        mime_type, _ = mimetypes.guess_type(filename)
        if not mime_type:
            # Types MIME par défaut selon l'extension
            ext = file_path.suffix.lower()
            mime_types_map = {
                '.pdf': 'application/pdf',
                '.zip': 'application/zip',
                '.doc': 'application/msword',
                '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                '.xls': 'application/vnd.ms-excel',
                '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                '.csv': 'text/csv',
                '.png': 'image/png',
                '.jpg': 'image/jpeg',
                '.jpeg': 'image/jpeg',
                '.gif': 'image/gif',
                '.bmp': 'image/bmp',
                '.svg': 'image/svg+xml'
            }
            mime_type = mime_types_map.get(ext, 'application/octet-stream')
        
        # Pour les PDF et images, permettre l'affichage inline, pour les autres forcer le téléchargement
        previewable_types = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/bmp', 'image/svg+xml']
        disposition = "inline" if mime_type in previewable_types else "attachment"
        
        return FileResponse(
            path=str(file_path),
            filename=filename,
            media_type=mime_type,
            headers={"Content-Disposition": f"{disposition}; filename={filename}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur lors du téléchargement du fichier {filename} de l'AO {ao_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# === Health endpoint pour le frontend ===

@router.get("/health", include_in_schema=False)
async def frontend_health():
    """Health check pour le frontend."""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "version": settings.app_version,
    }


# === Update JSON data endpoint ===

class JsonDataUpdate(BaseModel):
    """Schéma pour mise à jour partielle des données JSON."""
    path: str  # Chemin dans le JSON (ex: "informations_generales.dates.ouverture_plis.date")
    value: Any  # Nouvelle valeur


@router.patch("/{ao_id}/json-data", response_model=ApiResponse)
async def update_json_data(
    ao_id: str,
    update: JsonDataUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Met à jour une valeur dans les données JSON extraites."""
    # Retry logic pour gérer les deadlocks
    max_retries = 3
    for attempt in range(max_retries):
        try:
            # Vérifier les permissions d'édition
            await check_permission(db, current_user, ao_id, require_edit=True)
            
            from sqlalchemy.orm import selectinload
            # Utiliser FOR UPDATE pour verrouiller la ligne et éviter les deadlocks
            stmt = select(AppelOffre).where(AppelOffre.id == ao_id).with_for_update().options(
                selectinload(AppelOffre.extraction),
                selectinload(AppelOffre.donnees_metier)
            )
            result = await db.execute(stmt)
            ao = result.scalar_one_or_none()
        
            if not ao:
                return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}

            dm = getattr(ao, "donnees_metier", None)
            has_dm_json = bool(dm and getattr(dm, "json_data", None))
            has_extraction_json = bool(ao.extraction and ao.extraction.raw_json)

            if not has_dm_json and not has_extraction_json:
                return {"data": None, "error": {"code": "NO_DATA", "message": "Pas de données JSON pour cet appel d'offre"}}

            # Source de vérité pour le frontend: DonneesMetier.json_data quand disponible.
            # Sinon fallback sur ExtractionOCR.raw_json.
            import copy
            if has_dm_json:
                json_data = copy.deepcopy(dm.json_data)
            elif has_extraction_json:
                json_data = copy.deepcopy(ao.extraction.raw_json)
            else:
                json_data = {}
            
            # Naviguer vers le chemin et mettre à jour la valeur
            path_parts = update.path.split(".")
            current = json_data
            
            # Naviguer jusqu'à l'avant-dernier élément
            for part in path_parts[:-1]:
                # Vérifier si c'est un index de liste (nombre)
                if part.isdigit():
                    idx = int(part)
                    if not isinstance(current, list):
                        raise ValueError(f"Tentative d'accéder à l'index {idx} sur un non-liste: {type(current)}")
                    if idx >= len(current):
                        raise ValueError(f"Index {idx} hors limite (longueur: {len(current)})")
                    current = current[idx]
                else:
                    # C'est une clé de dictionnaire
                    if not isinstance(current, dict):
                        raise ValueError(f"Tentative d'accéder à la clé '{part}' sur un non-dictionnaire: {type(current)}")
                    if part not in current:
                        current[part] = {}
                    current = current[part]
            
            # Mettre à jour la valeur finale
            last_part = path_parts[-1]
            if last_part.isdigit():
                idx = int(last_part)
                if not isinstance(current, list):
                    raise ValueError(f"Tentative d'assigner à l'index {idx} sur un non-liste: {type(current)}")
                if idx >= len(current):
                    raise ValueError(f"Index {idx} hors limite (longueur: {len(current)})")
                current[idx] = update.value
            else:
                if not isinstance(current, dict):
                    raise ValueError(f"Tentative d'assigner à la clé '{last_part}' sur un non-dictionnaire: {type(current)}")
                current[last_part] = update.value
            
            from sqlalchemy import update as sql_update
            from app.models.extraction import ExtractionOCR, DonneesMetier

            # Sauvegarder les modifications - update SQL direct pour éviter les soucis de tracking JSONB
            if ao.extraction:
                logger.info(f"Updating raw_json for extraction {ao.extraction.id}")
                stmt = sql_update(ExtractionOCR).where(
                    ExtractionOCR.appel_offre_id == ao_id
                ).values(raw_json=json_data)
                await db.execute(stmt)

            if dm:
                logger.info(f"Updating json_data for donnees_metier {dm.id}")
                stmt = sql_update(DonneesMetier).where(
                    DonneesMetier.appel_offre_id == ao_id
                ).values(json_data=json_data)
                await db.execute(stmt)
            
            ao.updated_at = datetime.utcnow()
            
            await db.commit()
            
            # Recharger l'AO avec les données fraîches
            from sqlalchemy.orm import selectinload
            stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
                selectinload(AppelOffre.extraction),
                selectinload(AppelOffre.donnees_metier)
            )
            result = await db.execute(stmt)
            ao = result.scalar_one()
            
            logger.info(f"JSON data updated for AO {ao_id}: {update.path} = {update.value}")
            
            return {
                "data": ao_to_frontend(ao),
                "error": None
            }
        except HTTPException:
            # Re-lever les HTTPException (403, 404, etc.) sans les catcher
            raise
        except Exception as e:
            # Vérifier si c'est un deadlock et retry
            error_msg = str(e)
            if 'deadlock' in error_msg.lower() and attempt < max_retries - 1:
                logger.warning(f"Deadlock détecté lors de la mise à jour du JSON pour AO {ao_id}, tentative {attempt + 1}/{max_retries}")
                await db.rollback()
                # Attendre un peu avant de réessayer (backoff exponentiel)
                import asyncio
                await asyncio.sleep(0.1 * (2 ** attempt))
                continue
            
            # Si ce n'est pas un deadlock ou si on a épuisé les tentatives
            logger.error(f"Erreur lors de la mise à jour du JSON pour AO {ao_id}: {e}")
            await db.rollback()
            return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}
    
    # Si on arrive ici, toutes les tentatives ont échoué
    return {"data": None, "error": {"code": "SERVER_ERROR", "message": "Impossible de mettre à jour après plusieurs tentatives"}}
