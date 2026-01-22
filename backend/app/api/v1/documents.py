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
from app.models.user import User
from app.config import settings
from app.core.dependencies import get_current_user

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
    exigence_descriptive: Optional[str] = None
    applicabilite: Optional[str] = None  # "par_concurrent" (Commun) ou "par_lot" (Lot X)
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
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
        
        # Vérifier les permissions d'upload
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            stmt_perm = select(AOUserPermission).where(
                AOUserPermission.user_id == current_user.id,
                AOUserPermission.ao_id == ao_id
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission or not permission.can_edit:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas le droit de modifier cet appel d'offres"}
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
            "url": f"/api/v1/documents/{ao_id}/file/{file_id}",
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Supprime un fichier document."""
    try:
        logger.info(f"DELETE appelé - ao_id={ao_id}, file_id={file_id}, section_id={section_id}, document_index={document_index}")
        
        # Vérifier les permissions de suppression
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            stmt_perm = select(AOUserPermission).where(
                AOUserPermission.user_id == current_user.id,
                AOUserPermission.ao_id == ao_id
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission or not permission.can_edit:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas le droit de modifier cet appel d'offres"}
                }
        
        # Chercher et supprimer le fichier
        base_path = settings.upload_dir / f"ao_{ao_id}"
        
        file_deleted = False
        for file_path in base_path.rglob(f"{file_id}.*"):
            if file_path.is_file():
                os.remove(file_path)
                file_deleted = True
                logger.info(f"Fichier physique supprimé: {file_path}")
                break
        
        if not file_deleted:
            logger.warning(f"Fichier physique non trouvé: {file_id}")
            # On continue quand même pour nettoyer les métadonnées
        
        # Mettre à jour les métadonnées
        logger.info(f"Mise à jour métadonnées pour suppression de {file_id}")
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Ajoute un nouveau document requis à une section."""
    try:
        # Vérifier les permissions d'édition selon l'enveloppe
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            stmt_perm = select(AOUserPermission).where(
                AOUserPermission.user_id == current_user.id,
                AOUserPermission.ao_id == ao_id
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas accès à cet appel d'offres"}
                }
            
            # Vérifier la permission d'édition
            if not permission.can_edit:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas le droit de modifier cet appel d'offres"}
                }
        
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
            "exigence_descriptive": document.exigence_descriptive,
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Met à jour un document requis existant."""
    try:
        # Vérifier les permissions d'édition selon l'enveloppe
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            stmt_perm = select(AOUserPermission).where(
                AOUserPermission.user_id == current_user.id,
                AOUserPermission.ao_id == ao_id
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas accès à cet appel d'offres"}
                }
            
            # Vérifier la permission d'édition
            if not permission.can_edit:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas le droit de modifier cet appel d'offres"}
                }
        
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
            "exigence_descriptive": document.exigence_descriptive,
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
    lot_index: int = None,  # Index du lot (optionnel, pour AO avec lots multiples)
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Supprime un document requis."""
    try:
        logger.info(f"DELETE document requis - ao_id={ao_id}, section_id={section_id}, index={index}, lot_index={lot_index}")
        
        # Vérifier les permissions d'édition selon l'enveloppe (car supprimer un doc requis modifie l'enveloppe)
        if current_user.role != "admin":
            from app.models.ao_user_permission import AOUserPermission
            stmt_perm = select(AOUserPermission).where(
                AOUserPermission.user_id == current_user.id,
                AOUserPermission.ao_id == ao_id
            )
            result_perm = await db.execute(stmt_perm)
            permission = result_perm.scalar_one_or_none()
            
            if not permission:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas accès à cet appel d'offres"}
                }
            
            # Vérifier la permission d'édition
            if not permission.can_edit:
                return {
                    "data": None,
                    "error": {"code": "FORBIDDEN", "message": "Vous n'avez pas le droit de modifier cet appel d'offres"}
                }
        
        ao, json_data = await _get_ao_with_json(db, ao_id)
        
        if not ao:
            logger.error(f"AO non trouvé: {ao_id}")
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Appel d'offres non trouvé"}
            }
        
        path = _get_json_path(section_id)
        if not path:
            logger.error(f"Section invalide: {section_id}")
            return {
                "data": None,
                "error": {"code": "INVALID_SECTION", "message": f"Section {section_id} invalide"}
            }
        
        logger.info(f"Chemin JSON pour {section_id}: {path}")
        
        # Vérifier si c'est un AO avec lots multiples
        deleted_doc = None
        doc_list = None
        has_lots = 'lots' in json_data and isinstance(json_data['lots'], list) and len(json_data['lots']) > 0
        
        if has_lots:
            logger.info(f"AO avec lots multiples détecté, {len(json_data['lots'])} lots")
            
            # Si lot_index est spécifié, chercher uniquement dans ce lot
            if lot_index is not None and 0 <= lot_index < len(json_data['lots']):
                lot = json_data['lots'][lot_index]
                try:
                    current = lot
                    for key in path[:-1]:
                        if key not in current:
                            logger.warning(f"Clé {key} non trouvée dans le lot {lot_index}")
                            break
                        current = current[key]
                    else:
                        if path[-1] in current:
                            doc_list = current[path[-1]]
                            if 0 <= index < len(doc_list):
                                deleted_doc = doc_list.pop(index)
                                logger.info(f"Document supprimé du lot {lot_index}: {deleted_doc.get('document', 'N/A')}")
                except Exception as e:
                    logger.error(f"Erreur lors de la suppression dans lot {lot_index}: {e}")
            else:
                # Chercher dans tous les lots
                for lot_idx, lot in enumerate(json_data['lots']):
                    try:
                        current = lot
                        found = True
                        for key in path[:-1]:
                            if key not in current:
                                found = False
                                break
                            current = current[key]
                        
                        if found and path[-1] in current:
                            doc_list = current[path[-1]]
                            if 0 <= index < len(doc_list):
                                deleted_doc = doc_list.pop(index)
                                logger.info(f"Document supprimé du lot {lot_idx}: {deleted_doc.get('document', 'N/A')}")
                                break
                    except Exception as e:
                        logger.warning(f"Erreur lot {lot_idx}: {e}")
                        continue
        else:
            # AO sans lots (lot unique) - chercher à la racine
            logger.info("AO sans lots, recherche à la racine")
            try:
                current = json_data
                for key in path[:-1]:
                    if key not in current:
                        logger.error(f"Clé {key} non trouvée à la racine")
                        return {
                            "data": None,
                            "error": {"code": "PATH_NOT_FOUND", "message": f"Chemin non trouvé"}
                        }
                    current = current[key]
                
                if path[-1] in current:
                    doc_list = current[path[-1]]
                    if 0 <= index < len(doc_list):
                        deleted_doc = doc_list.pop(index)
                        logger.info(f"Document supprimé de la racine: {deleted_doc.get('document', 'N/A')}")
            except Exception as e:
                logger.error(f"Erreur lors de la suppression à la racine: {e}")
        
        if not deleted_doc:
            logger.error("Document non trouvé")
            return {
                "data": None,
                "error": {"code": "NOT_FOUND", "message": "Document non trouvé"}
            }
        
        # Récupérer les fichiers uploadés avant de les supprimer
        uploaded_files = json_data.get("_uploaded_files", {})
        
        # Supprimer les fichiers uploadés pour ce document (physiques)
        await _delete_uploaded_files_for_document(ao_id, section_id, index, uploaded_files)
        
        # Nettoyer et réindexer les métadonnées _uploaded_files
        if "_uploaded_files" in json_data:
            # Clé du document supprimé
            deleted_key = f"{section_id}_{index}"
            prefix = f"{section_id}_"
            
            # Supprimer les fichiers du document supprimé
            if deleted_key in json_data["_uploaded_files"]:
                del json_data["_uploaded_files"][deleted_key]
                logger.info(f"Métadonnées _uploaded_files supprimées pour la clé {deleted_key}")
            
            # Réindexer les documents suivants pour éviter le décalage
            # (document à l'index 6 devient index 5, etc.)
            new_uploaded_files = {}
            for key, files in json_data["_uploaded_files"].items():
                if key.startswith(prefix):
                    try:
                        # Extraire l'index après le préfixe section_id_
                        old_idx_str = key[len(prefix):]
                        old_idx = int(old_idx_str)
                        if old_idx > index:
                            # Décaler l'index
                            new_key = f"{section_id}_{old_idx - 1}"
                            # Mettre à jour le documentIndex dans chaque fichier
                            updated_files = []
                            for f in files:
                                updated_f = {**f, 'documentIndex': old_idx - 1}
                                updated_files.append(updated_f)
                            new_uploaded_files[new_key] = updated_files
                            logger.info(f"Réindexation: {key} -> {new_key}")
                        else:
                            # Garder tel quel (index < celui supprimé)
                            new_uploaded_files[key] = files
                    except ValueError:
                        # Clé avec format inhabituel, garder telle quelle
                        new_uploaded_files[key] = files
                else:
                    # Autres sections, garder telles quelles
                    new_uploaded_files[key] = files
            
            json_data["_uploaded_files"] = new_uploaded_files
        
        logger.info(f"Appel de _save_json_data pour sauvegarder les changements")
        await _save_json_data(db, ao_id, json_data)
        logger.info(f"Données sauvegardées avec succès")
        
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
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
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
    logger.info(f"_save_json_data appelée pour ao_id={ao_id}")
    
    stmt = select(AppelOffre).where(AppelOffre.id == ao_id).options(
        selectinload(AppelOffre.extraction),
        selectinload(AppelOffre.donnees_metier)
    )
    result = await db.execute(stmt)
    ao = result.scalar_one_or_none()
    
    if ao:
        logger.info(f"AO trouvé - extraction={ao.extraction is not None}, donnees_metier={ao.donnees_metier is not None}")
        
        if ao.extraction:
            ao.extraction.raw_json = json_data
            # Forcer SQLAlchemy à détecter le changement sur le JSON
            flag_modified(ao.extraction, "raw_json")
            logger.info("raw_json mis à jour et marqué comme modifié")
            
        if ao.donnees_metier:
            ao.donnees_metier.json_data = json_data
            # Forcer SQLAlchemy à détecter le changement sur le JSON
            flag_modified(ao.donnees_metier, "json_data")
            logger.info("json_data mis à jour et marqué comme modifié")
        
        await db.commit()
        logger.info("Transaction committée avec succès")
        await db.refresh(ao)
        logger.info("AO rafraîchi depuis la DB")
    else:
        logger.error(f"AO non trouvé pour ao_id={ao_id}")


async def _update_document_metadata(
    db: AsyncSession,
    ao_id: str,
    section_id: str,
    document_index: int,
    file_data: dict,
    action: str = "add"
):
    """Met à jour les métadonnées des fichiers uploadés dans le JSON."""
    logger.info(f"_update_document_metadata appelée - ao_id={ao_id}, section_id={section_id}, document_index={document_index}, action={action}")
    
    ao, json_data = await _get_ao_with_json(db, ao_id)
    
    if not ao or not json_data:
        logger.warning(f"AO ou JSON data non trouvés pour ao_id={ao_id}")
        return
    
    # Créer la structure pour stocker les fichiers uploadés
    if "_uploaded_files" not in json_data:
        json_data["_uploaded_files"] = {}
        logger.info("Création de la clé _uploaded_files dans json_data")
    
    key = f"{section_id}_{document_index}"
    logger.info(f"Clé construite: {key}")
    
    if action == "add":
        if key not in json_data["_uploaded_files"]:
            json_data["_uploaded_files"][key] = []
        json_data["_uploaded_files"][key].append(file_data)
        logger.info(f"Fichier ajouté - total pour {key}: {len(json_data['_uploaded_files'][key])}")
    elif action == "remove":
        if key in json_data["_uploaded_files"]:
            before_count = len(json_data["_uploaded_files"][key])
            json_data["_uploaded_files"][key] = [
                f for f in json_data["_uploaded_files"][key]
                if f.get("id") != file_data.get("id")
            ]
            after_count = len(json_data["_uploaded_files"][key])
            logger.info(f"Suppression - fichiers avant: {before_count}, après: {after_count}")
            
            # Supprimer la clé si vide
            if after_count == 0:
                del json_data["_uploaded_files"][key]
                logger.info(f"Clé {key} supprimée car vide")
        else:
            logger.warning(f"Clé {key} non trouvée dans _uploaded_files pour suppression")
    
    logger.info(f"Sauvegarde des données JSON pour ao_id={ao_id}")
    await _save_json_data(db, ao_id, json_data)
    logger.info(f"Données JSON sauvegardées avec succès")


async def _delete_uploaded_files_for_document(ao_id: str, section_id: str, document_index: int, uploaded_files: dict = None):
    """Supprime tous les fichiers uploadés pour un document requis."""
    logger.info(f"Suppression des fichiers uploadés pour ao_id={ao_id}, section_id={section_id}, document_index={document_index}")
    
    key = f"{section_id}_{document_index}"
    
    # Si on a les métadonnées, supprimer les fichiers par leur storagePath
    if uploaded_files and key in uploaded_files:
        for file_info in uploaded_files[key]:
            try:
                storage_path = file_info.get('storagePath')
                if storage_path:
                    file_path = Path(storage_path)
                    if file_path.exists() and file_path.is_file():
                        file_path.unlink()
                        logger.info(f"Fichier supprimé: {file_path}")
            except Exception as e:
                logger.warning(f"Erreur suppression fichier: {e}")
        return
    
    # Fallback: chercher les fichiers par pattern dans le dossier
    base_path = settings.upload_dir / f"ao_{ao_id}"
    if base_path.exists():
        # Chercher tous les fichiers associés au document
        for file_path in base_path.rglob("*"):
            if file_path.is_file():
                # On ne peut pas déterminer le document_index depuis le nom du fichier
                # Donc on utilise les métadonnées ci-dessus si disponibles
                pass
