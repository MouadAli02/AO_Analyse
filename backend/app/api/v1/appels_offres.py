"""Endpoints API compatibles avec le frontend pour les Appels d'Offres."""
import logging
from typing import List, Optional, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm.attributes import flag_modified
from pydantic import BaseModel, Field
from enum import Enum

from app.database import get_db
from app.models import AppelOffre
from app.services.ao_service import AOService
from app.services.upload_service import UploadService
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/appels-offres", tags=["Appels d'Offres Frontend"])


# === Schémas pour le frontend ===

class FrontendStatus(str, Enum):
    """Statuts utilisés par le frontend."""
    BROUILLON = "brouillon"
    EN_PREPARATION = "en_preparation"
    SOUMIS = "soumis"
    EN_EVALUATION = "en_evaluation"
    GAGNE = "gagne"
    PERDU = "perdu"
    ABANDONNE = "abandonne"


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
    status: str = "brouillon"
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
    status: Optional[str] = "brouillon"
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

def map_status_backend_to_frontend(backend_status: str) -> str:
    """Mappe les statuts backend vers frontend (DEPRECATED - utiliser business_status directement)."""
    return backend_status


def map_status_frontend_to_backend(frontend_status: str) -> str:
    """Mappe les statuts frontend vers backend (DEPRECATED - utiliser business_status directement)."""
    return frontend_status


def ao_to_frontend(ao: AppelOffre) -> dict:
    """Convertit un AppelOffre en format frontend."""
    # Extraire les données du JSON si disponible
    json_data = None
    title = ""
    client = None
    date_limite = None
    date_ouverture_plis = None
    heure_ouverture_plis = None
    budget = None
    
    if hasattr(ao, 'extraction') and ao.extraction and ao.extraction.raw_json:
        json_data = ao.extraction.raw_json
        info = json_data.get('informations_generales', {}) if json_data else {}
        title = info.get('objet', '') or f"AO-{ao.id[:8]}"
        client = info.get('client')
        date_limite = info.get('date_limite_depot')
        # Récupérer la date d'ouverture des plis
        dates_info = info.get('dates', {})
        if dates_info:
            ouverture_plis = dates_info.get('ouverture_plis', {})
            if ouverture_plis:
                date_ouverture_plis = ouverture_plis.get('date')
                heure_ouverture_plis = ouverture_plis.get('heure')
        budget_info = info.get('budget_estimatif', {})
        budget = budget_info.get('acquisition') if isinstance(budget_info, dict) else None
    
    if hasattr(ao, 'donnees_metier') and ao.donnees_metier:
        dm = ao.donnees_metier
        if hasattr(dm, 'json_data') and dm.json_data:
            json_data = dm.json_data
            info = json_data.get('informations_generales', {}) if json_data else {}
            title = title or info.get('objet', '') or f"AO-{ao.id[:8]}"
            client = client or info.get('client')
            date_limite = date_limite or info.get('date_limite_depot')
            # Récupérer la date d'ouverture des plis si pas déjà récupérée
            if not date_ouverture_plis:
                dates_info = info.get('dates', {})
                if dates_info:
                    ouverture_plis = dates_info.get('ouverture_plis', {})
                    if ouverture_plis:
                        date_ouverture_plis = ouverture_plis.get('date')
                        heure_ouverture_plis = ouverture_plis.get('heure')
    
    # Utiliser date_ouverture_plis comme date_limite si disponible
    effective_date_limite = date_ouverture_plis or date_limite
    
    # Fallback pour le titre
    if not title:
        title = ao.ao_number or f"AO-{ao.id[:8]}"
    
    created_at = ao.created_at.isoformat() if ao.created_at else datetime.utcnow().isoformat()
    updated_at = ao.updated_at.isoformat() if ao.updated_at else created_at
    
    # Utiliser business_status si disponible, sinon fallback sur status
    business_status = getattr(ao, 'business_status', None) or ao.status
    
    # Lire la date de publication depuis metadata.json si présent
    publication_date = None
    publication_heure = None
    try:
        from pathlib import Path
        import json as json_module
        metadata_path = Path(ao.input_path) / "metadata.json"
        
        # Si metadata.json n'existe pas dans input, chercher dans archive
        if not metadata_path.exists():
            archive_path = Path(str(ao.input_path).replace("/input/", "/archive/").replace("\\input\\", "\\archive\\"))
            metadata_path = archive_path / "metadata.json"
        
        if metadata_path.exists():
            with open(metadata_path, "r", encoding="utf-8") as f:
                metadata = json_module.load(f)
                publication_date = metadata.get("publication_date")
                publication_heure = metadata.get("publication_heure")
    except Exception as e:
        logger.error(f"Erreur lecture metadata.json: {e}")
    
    return {
        "id": ao.id,
        "title": title,
        "client": client,
        "numero_ao": ao.ao_number,
        "numeroAo": ao.ao_number,
        "dateLimiteDepot": effective_date_limite,
        "date_limite_depot": effective_date_limite,
        "date_ouverture_plis": date_ouverture_plis,
        "heure_ouverture_plis": heure_ouverture_plis,
        "budget": budget,
        "status": business_status,
        "processing_status": ao.status,
        "jsonData": json_data,
        "json_data": json_data,
        "notes": ao.error_message or "",
        "createdAt": created_at,
        "created_at": created_at,
        "updatedAt": updated_at,
        "updated_at": updated_at,
        "publication_date": publication_date,
        "publication_heure": publication_heure,
    }


# === Endpoints ===

@router.get("", response_model=ApiResponse)
async def list_appels_offres(
    status: Optional[str] = Query(None, description="Filtrer par statut"),
    db: AsyncSession = Depends(get_db)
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
        
        # Convertir au format frontend
        data = [ao_to_frontend(ao) for ao in aos]
        
        return {"data": data, "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la liste des AOs: {e}")
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.get("/{ao_id}", response_model=ApiResponse)
async def get_appel_offre(
    ao_id: str,
    db: AsyncSession = Depends(get_db)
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
        
        return {"data": ao_to_frontend(ao), "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la récupération de l'AO {ao_id}: {e}")
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.get("/numero/{numero_ao}", response_model=ApiResponse)
async def get_appel_offre_by_numero(
    numero_ao: str,
    db: AsyncSession = Depends(get_db)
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
    db: AsyncSession = Depends(get_db)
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
            business_status=ao_data.status or "brouillon",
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
    db: AsyncSession = Depends(get_db)
):
    """Met à jour un appel d'offre."""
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
        
        # Mettre à jour les champs
        if ao_data.numero_ao is not None:
            ao.ao_number = ao_data.numero_ao
        if ao_data.status is not None:
            ao.status = map_status_frontend_to_backend(ao_data.status)
        if ao_data.notes is not None:
            ao.error_message = ao_data.notes
        
        # Mettre à jour json_data
        json_data = ao_data.json_data or ao_data.jsonData
        if json_data is not None:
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
    except Exception as e:
        logger.error(f"Erreur lors de la mise à jour de l'AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.patch("/{ao_id}/status", response_model=ApiResponse)
async def update_status(
    ao_id: str,
    status_data: StatusUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Met à jour uniquement le statut métier d'un appel d'offre."""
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
        
        # Mettre à jour le statut métier (business_status) et non le statut technique (status)
        ao.business_status = status_data.status
        ao.updated_at = datetime.utcnow()
        
        await db.commit()
        await db.refresh(ao)
        
        logger.info(f"Statut métier AO mis à jour: {ao.id} -> {status_data.status}")
        return {"data": ao_to_frontend(ao), "error": None}
    except Exception as e:
        logger.error(f"Erreur lors de la mise à jour du statut de l'AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.delete("/{ao_id}", response_model=ApiResponse)
async def delete_appel_offre(
    ao_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Supprime un appel d'offre."""
    try:
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {"data": None, "error": {"code": "NOT_FOUND", "message": "Appel d'offre non trouvé"}}
        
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
    except Exception as e:
        logger.error(f"Erreur lors de la suppression de l'AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}


@router.get("/{ao_id}/original-documents", response_model=ApiResponse)
async def get_original_documents(
    ao_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Récupère la liste des documents PDF originaux uploadés lors de la création de l'AO."""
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
        
        # Vérifier d'abord dans input_path
        if not input_dir.exists() or not list(input_dir.glob("*.pdf")):
            # Si vide ou inexistant, chercher dans archive
            # Remplacer data/input par data/archive
            archive_path = Path(str(input_dir).replace("/input/", "/archive/").replace("\\input\\", "\\archive\\"))
            if archive_path.exists():
                input_dir = archive_path
                logger.info(f"Documents trouvés dans archive: {archive_path}")
            else:
                return {"data": [], "error": None}
        
        documents = []
        for file_path in input_dir.glob("*.pdf"):
            if file_path.is_file():
                file_size = file_path.stat().st_size
                # Construire l'URL pour accéder au fichier
                file_url = f"/api/appels-offres/{ao_id}/original-documents/{file_path.name}"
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
    db: AsyncSession = Depends(get_db)
):
    """Upload de fichiers PDF et création d'un AO."""
    logger.info(f"Upload reçu - publication_date: {publication_date}, publication_heure: {publication_heure}")
    try:
        from uuid import uuid4
        from pathlib import Path
        
        # Valider les fichiers
        for file in files:
            if not file.filename.lower().endswith('.pdf'):
                return {"data": None, "error": {"code": "INVALID_FILE", "message": f"Le fichier {file.filename} n'est pas un PDF"}}
        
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
        
        # Créer l'AO
        ao = AppelOffre(
            id=ao_id,
            status="uploaded",
            business_status="brouillon",
            input_path=str(input_path),
            total_documents=len(files),
            total_size_bytes=total_size,
        )
        
        db.add(ao)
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
    db: AsyncSession = Depends(get_db)
):
    """Télécharge ou prévisualise un document PDF original."""
    try:
        from pathlib import Path
        from fastapi.responses import FileResponse
        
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
        
        return FileResponse(
            path=str(file_path),
            filename=filename,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename={filename}"}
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
    db: AsyncSession = Depends(get_db)
):
    """Met à jour une valeur dans les données JSON extraites."""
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
    except Exception as e:
        logger.error(f"Erreur lors de la mise à jour du JSON pour AO {ao_id}: {e}")
        await db.rollback()
        return {"data": None, "error": {"code": "SERVER_ERROR", "message": str(e)}}
