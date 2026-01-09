"""API endpoints pour la gestion des documents des enveloppes."""
import logging
import os
import shutil
from datetime import datetime
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.orm.attributes import flag_modified

from app.database import get_db
from app.models import AppelOffre, ExtractionOCR, DonneesMetier
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["Documents Enveloppes"])

# ============================================
# Schémas Pydantic
# ============================================

class DocumentUploadResponse(BaseModel):
    """Réponse après upload d'un document."""
    id: str
    name: str
    size: int
    type: str
    url: str
    uploadedAt: str
    enveloppe: str
    sectionId: str
    documentIndex: int


class DocumentRequis(BaseModel):
    """Schéma d'un document requis - tous les documents sont éliminatoires."""
    document: str
    exigence: Optional[str] = None
    reference: Optional[str] = None


class ApiResponse(BaseModel):
    """Réponse API standardisée."""
    data: Optional[dict] = None
    error: Optional[dict] = None


# ============================================
# Helpers
# ============================================

def get_upload_path(ao_id: str, enveloppe: str, section_id: str) -> Path:
    """Retourne le chemin d'upload pour un document."""
    base_path = settings.upload_dir / f"ao_{ao_id}" / enveloppe / section_id
    base_path.mkdir(parents=True, exist_ok=True)
    return base_path


def get_allowed_extensions() -> set:
    """Extensions autorisées pour les documents."""
    return {'.pdf', '.doc', '.docx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.gif'}


def validate_file_extension(filename: str) -> bool:
    """Valide l'extension du fichier."""
    ext = Path(filename).suffix.lower()
    return ext in get_allowed_extensions()


def get_mime_type(filename: str) -> str:
    """Retourne le type MIME basé sur l'extension."""
    ext = Path(filename).suffix.lower()
    mime_types = {
        '.pdf': 'application/pdf',
        '.doc': 'application/msword',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '.xls': 'application/vnd.ms-excel',
        '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
    }
    return mime_types.get(ext, 'application/octet-stream')


# ============================================
# Endpoints Upload
# ============================================

@router.post("/{ao_id}/upload", response_model=ApiResponse)
async def upload_document(
    ao_id: str,
    file: UploadFile = File(...),
    enveloppe: str = Form(...),  # env1, env2, env3
    section_id: str = Form(...),  # env1_admin, env1_tech, env2, env3_methodo, env3_equipe
    document_index: int = Form(...),  # Index du document requis
    db: AsyncSession = Depends(get_db)
):
    """
    Upload un fichier pour un document requis d'une enveloppe.
    
    Args:
        ao_id: ID de l'appel d'offres
        file: Fichier à uploader
        enveloppe: Identifiant de l'enveloppe (env1, env2, env3)
        section_id: Identifiant de la section (env1_admin, env1_tech, etc.)
        document_index: Index du document requis dans la liste
    """
    try:
        # Vérifier que l'AO existe
        stmt = select(AppelOffre).where(AppelOffre.id == ao_id)
        result = await db.execute(stmt)
        ao = result.scalar_one_or_none()
        
        if not ao:
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": f"Appel d'offres {ao_id} non trouvé"}
            }
        
        # Valider le fichier
        if not file.filename:
            return {
                "data": None,
                "error": {"code": "INVALID_FILE", "message": "Nom de fichier manquant"}
            }
        
        if not validate_file_extension(file.filename):
            return {
                "data": None,
                "error": {
                    "code": "INVALID_EXTENSION",
                    "message": f"Extension non autorisée. Autorisées: {get_allowed_extensions()}"
                }
            }
        
        # Générer un ID unique pour le fichier
        file_id = str(uuid4())
        file_ext = Path(file.filename).suffix.lower()
        safe_filename = f"{file_id}{file_ext}"
        
        # Créer le dossier de destination
        upload_path = get_upload_path(ao_id, enveloppe, section_id)
        file_path = upload_path / safe_filename
        
        # Sauvegarder le fichier
        content = await file.read()
        file_size = len(content)
        
        # Vérifier la taille (max 50MB)
        max_size = 50 * 1024 * 1024  # 50MB
        if file_size > max_size:
            return {
                "data": None,
                "error": {"code": "FILE_TOO_LARGE", "message": f"Fichier trop volumineux. Max: 50MB"}
            }
        
        with open(file_path, "wb") as f:
            f.write(content)
        
        # Créer la métadonnée du document
        document_data = {
            "id": file_id,
            "name": file.filename,
            "size": file_size,
            "type": get_mime_type(file.filename),
            "url": f"/api/documents/{ao_id}/file/{file_id}",
            "uploadedAt": datetime.utcnow().isoformat(),
            "enveloppe": enveloppe,
            "sectionId": section_id,
            "documentIndex": document_index,
            "storagePath": str(file_path)
        }
        
        # Sauvegarder les métadonnées dans le JSON de l'AO
        await _update_document_metadata(db, ao_id, section_id, document_index, document_data, action="add")
        
        logger.info(f"Document uploadé: {file.filename} pour AO {ao_id}, section {section_id}")
        
        return {
            "data": document_data,
            "error": None
        }
        
    except Exception as e:
        logger.error(f"Erreur upload document: {e}")
        return {
            "data": None,
            "error": {"code": "UPLOAD_ERROR", "message": str(e)}
        }


@router.get("/{ao_id}/file/{file_id}")
async def get_document_file(
    ao_id: str,
    file_id: str,
    preview: bool = False,
    db: AsyncSession = Depends(get_db)
):
    """
    Télécharge ou visualise un fichier document.
    
    Args:
        ao_id: ID de l'appel d'offres
        file_id: ID du fichier
        preview: Si True, affiche dans le navigateur au lieu de télécharger
    """
    try:
        # Chercher le fichier dans tous les dossiers d'upload
        base_path = settings.upload_dir / f"ao_{ao_id}"
        
        if not base_path.exists():
            raise HTTPException(status_code=404, detail="Fichier non trouvé")
        
        # Rechercher le fichier récursivement
        for file_path in base_path.rglob(f"{file_id}.*"):
            if file_path.is_file():
                mime_type = get_mime_type(file_path.name)
                
                # Pour la prévisualisation, utiliser Content-Disposition: inline
                if preview:
                    from starlette.responses import Response
                    with open(file_path, "rb") as f:
                        content = f.read()
                    return Response(
                        content=content,
                        media_type=mime_type,
                        headers={
                            "Content-Disposition": f"inline; filename=\"{file_path.name}\""
                        }
                    )
                else:
                    return FileResponse(
                        path=str(file_path),
                        filename=file_path.name,
                        media_type=mime_type
                    )
        
        raise HTTPException(status_code=404, detail="Fichier non trouvé")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur récupération fichier: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{ao_id}/file/{file_id}", response_model=ApiResponse)
async def delete_document_file(
    ao_id: str,
    file_id: str,
    section_id: str,
    document_index: int,
    db: AsyncSession = Depends(get_db)
):
    """Supprime un fichier document."""
    try:
        # Chercher et supprimer le fichier
        base_path = settings.upload_dir / f"ao_{ao_id}"
        
        file_deleted = False
        for file_path in base_path.rglob(f"{file_id}.*"):
            if file_path.is_file():
                os.remove(file_path)
                file_deleted = True
                logger.info(f"Fichier supprimé: {file_path}")
                break
        
        if not file_deleted:
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Fichier non trouvé"}
            }
        
        # Mettre à jour les métadonnées
        await _update_document_metadata(db, ao_id, section_id, document_index, {"id": file_id}, action="remove")
        
        return {
            "data": {"id": file_id, "deleted": True},
            "error": None
        }
        
    except Exception as e:
        logger.error(f"Erreur suppression fichier: {e}")
        return {
            "data": None,
            "error": {"code": "DELETE_ERROR", "message": str(e)}
        }


# ============================================
# Endpoints CRUD Documents Requis
# ============================================

@router.post("/{ao_id}/enveloppe/{section_id}", response_model=ApiResponse)
async def add_document_requis(
    ao_id: str,
    section_id: str,
    document: DocumentRequis,
    db: AsyncSession = Depends(get_db)
):
    """Ajoute un nouveau document requis à une section."""
    try:
        # Récupérer l'AO avec ses données
        ao, json_data = await _get_ao_with_json(db, ao_id)
        
        if not ao:
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Appel d'offres non trouvé"}
            }
        
        # Mapper section_id vers le chemin JSON
        path = _get_json_path(section_id)
        if not path:
            return {
                "data": None,
                "error": {"code": "INVALID_SECTION", "message": f"Section {section_id} invalide"}
            }
        
        # Naviguer jusqu'à la liste de documents
        current = json_data
        for key in path[:-1]:
            if key not in current:
                current[key] = {}
            current = current[key]
        
        # Ajouter le document
        doc_list_key = path[-1]
        if doc_list_key not in current:
            current[doc_list_key] = []
        
        new_doc = {
            "document": document.document,
            "exigence": document.exigence,
            "reference": document.reference
        }
        current[doc_list_key].append(new_doc)
        
        # Sauvegarder
        await _save_json_data(db, ao_id, json_data)
        
        logger.info(f"Document requis ajouté: {document.document} dans {section_id}")
        
        return {
            "data": {"document": new_doc, "index": len(current[doc_list_key]) - 1},
            "error": None
        }
        
    except Exception as e:
        logger.error(f"Erreur ajout document requis: {e}")
        return {
            "data": None,
            "error": {"code": "ADD_ERROR", "message": str(e)}
        }


@router.put("/{ao_id}/enveloppe/{section_id}/{index}", response_model=ApiResponse)
async def update_document_requis(
    ao_id: str,
    section_id: str,
    index: int,
    document: DocumentRequis,
    db: AsyncSession = Depends(get_db)
):
    """Met à jour un document requis existant."""
    try:
        ao, json_data = await _get_ao_with_json(db, ao_id)
        
        if not ao:
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Appel d'offres non trouvé"}
            }
        
        path = _get_json_path(section_id)
        if not path:
            return {
                "data": None,
                "error": {"code": "INVALID_SECTION", "message": f"Section {section_id} invalide"}
            }
        
        # Naviguer jusqu'à la liste
        current = json_data
        for key in path[:-1]:
            if key not in current:
                return {
                    "data": None,
                    "error": {"code": "PATH_NOT_FOUND", "message": f"Chemin {path} non trouvé"}
                }
            current = current[key]
        
        # Initialiser la liste si elle n'existe pas
        if path[-1] not in current:
            current[path[-1]] = []
        
        doc_list = current[path[-1]]
        
        if index < 0 or index > len(doc_list):
            return {
                "data": None,
                "error": {"code": "INDEX_OUT_OF_RANGE", "message": f"Index {index} invalide"}
            }
        
        # Mettre à jour ou ajouter le document
        new_doc = {
            "document": document.document,
            "exigence": document.exigence,
            "reference": document.reference
        }
        
        if index == len(doc_list):
            # Ajouter un nouveau document à la fin
            doc_list.append(new_doc)
            logger.info(f"Document requis ajouté: index {index} dans {section_id}")
        else:
            # Mettre à jour le document existant
            doc_list[index] = new_doc
            logger.info(f"Document requis mis à jour: index {index} dans {section_id}")
        
        await _save_json_data(db, ao_id, json_data)
        
        return {
            "data": {"document": doc_list[index], "index": index},
            "error": None
        }
        
    except Exception as e:
        logger.error(f"Erreur mise à jour document requis: {e}")
        return {
            "data": None,
            "error": {"code": "UPDATE_ERROR", "message": str(e)}
        }


@router.delete("/{ao_id}/enveloppe/{section_id}/{index}", response_model=ApiResponse)
async def delete_document_requis(
    ao_id: str,
    section_id: str,
    index: int,
    db: AsyncSession = Depends(get_db)
):
    """Supprime un document requis."""
    try:
        ao, json_data = await _get_ao_with_json(db, ao_id)
        
        if not ao:
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Appel d'offres non trouvé"}
            }
        
        path = _get_json_path(section_id)
        if not path:
            return {
                "data": None,
                "error": {"code": "INVALID_SECTION", "message": f"Section {section_id} invalide"}
            }
        
        # Naviguer jusqu'à la liste
        current = json_data
        for key in path[:-1]:
            if key not in current:
                return {
                    "data": None,
                    "error": {"code": "PATH_NOT_FOUND", "message": f"Chemin non trouvé"}
                }
            current = current[key]
        
        # Vérifier que la liste existe
        if path[-1] not in current:
            return {
                "data": None,
                "error": {"code": "PATH_NOT_FOUND", "message": f"Liste de documents non trouvée"}
            }
        
        doc_list = current[path[-1]]
        
        if index < 0 or index >= len(doc_list):
            return {
                "data": None,
                "error": {"code": "INDEX_OUT_OF_RANGE", "message": f"Index {index} invalide"}
            }
        
        # Supprimer le document
        deleted_doc = doc_list.pop(index)
        
        # Supprimer aussi les fichiers uploadés pour ce document
        await _delete_uploaded_files_for_document(ao_id, section_id, index)
        
        await _save_json_data(db, ao_id, json_data)
        
        logger.info(f"Document requis supprimé: index {index} dans {section_id}")
        
        return {
            "data": {"deleted": deleted_doc, "index": index},
            "error": None
        }
        
    except Exception as e:
        logger.error(f"Erreur suppression document requis: {e}")
        return {
            "data": None,
            "error": {"code": "DELETE_ERROR", "message": str(e)}
        }


@router.get("/{ao_id}/uploaded", response_model=ApiResponse)
async def get_uploaded_documents(
    ao_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Récupère la liste de tous les documents uploadés pour un AO."""
    try:
        # Récupérer les métadonnées depuis le JSON
        ao, json_data = await _get_ao_with_json(db, ao_id)
        
        if not ao:
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Appel d'offres non trouvé"}
            }
        
        files = []
        
        # Lire depuis _uploaded_files si disponible
        if json_data and "_uploaded_files" in json_data:
            for key, file_list in json_data["_uploaded_files"].items():
                for file_data in file_list:
                    # Vérifier que le fichier existe toujours sur disque
                    file_path = Path(file_data.get("storagePath", ""))
                    if file_path.exists():
                        files.append({
                            "id": file_data.get("id"),
                            "name": file_data.get("name"),
                            "size": file_data.get("size"),
                            "type": file_data.get("type"),
                            "url": file_data.get("url"),
                            "enveloppe": file_data.get("enveloppe"),
                            "sectionId": file_data.get("sectionId"),
                            "documentIndex": file_data.get("documentIndex", 0),
                            "uploadedAt": file_data.get("uploadedAt")
                        })
        else:
            # Fallback: scanner le filesystem (pour les anciens fichiers)
            base_path = settings.upload_dir / f"ao_{ao_id}"
            
            if base_path.exists():
                for file_path in base_path.rglob("*"):
                    if file_path.is_file():
                        # Extraire les infos du chemin
                        relative = file_path.relative_to(base_path)
                        parts = relative.parts
                        
                        if len(parts) >= 3:
                            enveloppe = parts[0]
                            section_id = parts[1]
                            filename = file_path.name
                            file_id = file_path.stem
                            
                            files.append({
                                "id": file_id,
                                "name": filename,
                                "size": file_path.stat().st_size,
                                "type": get_mime_type(filename),
                                "url": f"/api/documents/{ao_id}/file/{file_id}",
                                "enveloppe": enveloppe,
                                "sectionId": section_id,
                                "documentIndex": 0,  # Par défaut 0 si pas de métadonnées
                                "uploadedAt": datetime.fromtimestamp(file_path.stat().st_mtime).isoformat()
                            })
        
        return {"data": {"files": files}, "error": None}
        
    except Exception as e:
        logger.error(f"Erreur liste documents uploadés: {e}")
        return {
            "data": None,
            "error": {"code": "LIST_ERROR", "message": str(e)}
        }


# ============================================
# Helpers internes
# ============================================

def _get_json_path(section_id: str) -> list:
    """Retourne le chemin JSON pour une section."""
    paths = {
        'env1_admin': ['enveloppe_1', 'dossier_administratif', 'documents_requis'],
        'env1_tech': ['enveloppe_1', 'dossier_technique_qualification_env1', 'documents_requis'],
        'env2': ['enveloppe_2', 'offre_financiere', 'documents_requis'],
        'env3_methodo': ['enveloppe_3', 'offre_technique', 'documents_requis'],
        'env3_equipe': ['enveloppe_3', 'equipe_projet', 'documents_equipe'],
        # Support des noms de sections backend directement
        'dossier_administratif': ['enveloppe_1', 'dossier_administratif', 'documents_requis'],
        'dossier_technique_qualification_env1': ['enveloppe_1', 'dossier_technique_qualification_env1', 'documents_requis'],
        'documentation_technique_depot_physique': ['documentation_technique_depot_physique', 'documents_concernes'],
        'offre_financiere': ['enveloppe_2', 'offre_financiere', 'documents_requis'],
        'offre_technique': ['enveloppe_3', 'offre_technique', 'documents_requis'],
        'equipe_projet': ['enveloppe_3', 'equipe_projet', 'documents_equipe'],
    }
    return paths.get(section_id, [])


async def _get_ao_with_json(db: AsyncSession, ao_id: str):
    """Récupère l'AO et ses données JSON."""
    stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
        selectinload(AppelOffre.extraction),
        selectinload(AppelOffre.donnees_metier)
    )
    result = await db.execute(stmt)
    ao = result.scalar_one_or_none()
    
    if not ao:
        return None, None
    
    # Récupérer les données JSON
    json_data = {}
    if ao.extraction and ao.extraction.raw_json:
        json_data = ao.extraction.raw_json
    elif ao.donnees_metier and ao.donnees_metier.json_data:
        json_data = ao.donnees_metier.json_data
    
    return ao, json_data


async def _save_json_data(db: AsyncSession, ao_id: str, json_data: dict):
    """Sauvegarde les données JSON modifiées."""
    stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
        selectinload(AppelOffre.extraction),
        selectinload(AppelOffre.donnees_metier)
    )
    result = await db.execute(stmt)
    ao = result.scalar_one_or_none()
    
    if ao:
        if ao.extraction:
            ao.extraction.raw_json = json_data
            # Forcer SQLAlchemy à détecter le changement sur le JSON
            flag_modified(ao.extraction, "raw_json")
        if ao.donnees_metier:
            ao.donnees_metier.json_data = json_data
            # Forcer SQLAlchemy à détecter le changement sur le JSON
            flag_modified(ao.donnees_metier, "json_data")
        
        await db.commit()
        await db.refresh(ao)


async def _update_document_metadata(
    db: AsyncSession,
    ao_id: str,
    section_id: str,
    document_index: int,
    file_data: dict,
    action: str = "add"
):
    """Met à jour les métadonnées des fichiers uploadés dans le JSON."""
    ao, json_data = await _get_ao_with_json(db, ao_id)
    
    if not ao or not json_data:
        return
    
    # Créer la structure pour stocker les fichiers uploadés
    if "_uploaded_files" not in json_data:
        json_data["_uploaded_files"] = {}
    
    key = f"{section_id}_{document_index}"
    
    if action == "add":
        if key not in json_data["_uploaded_files"]:
            json_data["_uploaded_files"][key] = []
        json_data["_uploaded_files"][key].append(file_data)
    elif action == "remove":
        if key in json_data["_uploaded_files"]:
            json_data["_uploaded_files"][key] = [
                f for f in json_data["_uploaded_files"][key]
                if f.get("id") != file_data.get("id")
            ]
    
    await _save_json_data(db, ao_id, json_data)


async def _delete_uploaded_files_for_document(ao_id: str, section_id: str, document_index: int):
    """Supprime tous les fichiers uploadés pour un document requis."""
    # Cette fonction est appelée quand on supprime un document requis
    # Elle nettoie les fichiers associés
    pass  # TODO: Implémenter si nécessaire
