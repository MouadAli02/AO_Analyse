"""Endpoints API pour les Appels d'Offres."""
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, UploadFile, File, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from pathlib import Path

from app.database import get_db
from app.models.user import User
from app.schemas import (
    AppelOffreCreate,
    AppelOffreResponse,
    AppelOffreListResponse,
    AppelOffreStatusResponse,
    DocumentResponse,
    ExtractionOCRResponse,
    DonneesMetierResponse,
)
from app.services.ao_service import AOService
from app.services.upload_service import UploadService
from app.config import settings
from app.core.dependencies import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ao", tags=["Appels d'Offres"])


@router.post("", response_model=AppelOffreResponse, status_code=status.HTTP_201_CREATED)
async def create_ao(
    files: List[UploadFile] = File(...),
    uploaded_by: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Crée un nouvel Appel d'Offre et upload les documents.
    
    Cette route:
    1. Crée un AO avec statut "uploaded"
    2. Crée le dossier input/ao_<ID>/
    3. Sauvegarde les fichiers PDF
    4. Calcule checksums et valide MIME types
    5. Enregistre les documents en DB
    6. Le watcher OCR-IA détectera automatiquement les fichiers
    
    Args:
        files: Liste de fichiers PDF (max 10, 50MB chacun)
        uploaded_by: Nom de l'utilisateur (optionnel)
        db: Session DB
    
    Returns:
        AppelOffre créé avec statut et chemins
    """
    from uuid import uuid4
    
    logger.info(f"📤 Creating new AO with {len(files)} files")
    
    # Générer ID unique
    ao_id = str(uuid4())
    
    # Créer dossier input avec chemin absolu
    input_path = (settings.input_dir / f"ao_{ao_id}").resolve()
    input_path.mkdir(parents=True, exist_ok=True)
    
    # Créer l'AO (stocker chemin absolu)
    ao_data = AppelOffreCreate(uploaded_by=uploaded_by)
    ao = await AOService.create_ao(
        db=db,
        ao_data=ao_data,
        input_path=str(input_path),
        ao_id=ao_id
    )
    
    # Upload des documents
    documents = await UploadService.upload_documents(
        db=db,
        ao_id=ao.id,
        files=files
    )
    
    # Commit et rafraîchir l'AO pour éviter lazy loading
    await db.commit()
    await db.refresh(ao)
    
    logger.info(
        f"✅ AO created: {ao.id}, "
        f"{len(documents)} documents, "
        f"path: {ao.input_path}"
    )
    
    return ao


@router.get("/{ao_id}", response_model=AppelOffreResponse)
async def get_ao(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère un AO par son ID.
    
    Args:
        ao_id: ID de l'AO
        db: Session DB
    
    Returns:
        Détails complets de l'AO
    """
    ao = await AOService.get_ao_by_id(db, ao_id, load_relations=False)
    return ao


@router.get("", response_model=AppelOffreListResponse)
async def list_aos(
    status: Optional[str] = Query(None, description="Filtrer par statut"),
    page: int = Query(1, ge=1, description="Numéro de page"),
    page_size: int = Query(50, ge=1, le=100, description="Taille de page"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Liste les AOs avec pagination et filtres.
    
    Args:
        status: Filtrer par statut (uploaded, processing, completed, failed, timeout)
        page: Numéro de page (commence à 1)
        page_size: Nombre d'éléments par page (max 100)
        db: Session DB
    
    Returns:
        Liste paginée d'AOs
    """
    skip = (page - 1) * page_size
    
    aos, total = await AOService.list_aos(
        db=db,
        status=status,
        skip=skip,
        limit=page_size
    )
    
    pages = (total + page_size - 1) // page_size
    
    return AppelOffreListResponse(
        items=aos,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages
    )


@router.get("/{ao_id}/status", response_model=AppelOffreStatusResponse)
async def get_ao_status(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère uniquement le statut d'un AO.
    
    Args:
        ao_id: ID de l'AO
        db: Session DB
    
    Returns:
        Statut et métadonnées de traitement
    """
    ao = await AOService.get_ao_by_id(db, ao_id)
    return ao


@router.get("/{ao_id}/documents", response_model=List[DocumentResponse])
async def get_ao_documents(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Liste les documents d'un AO.
    
    Args:
        ao_id: ID de l'AO
        db: Session DB
    
    Returns:
        Liste des documents
    """
    ao = await AOService.get_ao_by_id(db, ao_id, load_relations=True)
    return ao.documents


@router.get("/{ao_id}/extraction", response_model=ExtractionOCRResponse)
async def get_ao_extraction(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère l'extraction OCR brute (JSON validé).
    
    Args:
        ao_id: ID de l'AO
        db: Session DB
    
    Returns:
        Extraction OCR avec JSON brut et erreurs de validation
    """
    ao = await AOService.get_ao_by_id(db, ao_id, load_relations=True)
    
    if not ao.extraction:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No extraction found for this AO"
        )
    
    return ao.extraction


@router.get("/{ao_id}/metier", response_model=DonneesMetierResponse)
async def get_ao_donnees_metier(
    ao_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Récupère les données métier structurées.
    
    Args:
        ao_id: ID de l'AO
        db: Session DB
    
    Returns:
        Données métier extraites et structurées
    """
    ao = await AOService.get_ao_by_id(db, ao_id, load_relations=True)
    
    if not ao.donnees_metier:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No business data found for this AO"
        )
    
    return ao.donnees_metier


@router.post("/{ao_id}/documents", response_model=List[DocumentResponse], status_code=status.HTTP_201_CREATED)
async def add_documents_to_ao(
    ao_id: str,
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Ajoute des documents à un AO existant.
    
    Args:
        ao_id: ID de l'AO
        files: Fichiers à ajouter
        db: Session DB
    
    Returns:
        Liste des nouveaux documents
    """
    documents = await UploadService.upload_documents(
        db=db,
        ao_id=ao_id,
        files=files
    )
    
    logger.info(f"📎 {len(documents)} documents added to AO {ao_id}")
    
    return documents
