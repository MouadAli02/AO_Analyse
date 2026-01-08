"""Service de gestion des uploads de fichiers."""
import hashlib
import logging
import mimetypes
import shutil
from pathlib import Path
from typing import List, Optional

# Essayer d'importer magic, sinon utiliser mimetypes comme fallback
try:
    import magic
    USE_MAGIC = True
except ImportError:
    USE_MAGIC = False
    logging.warning("python-magic non disponible, utilisation de mimetypes comme fallback")

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import AppelOffre, Document
from app.schemas import DocumentCreate
from app.core.exceptions import (
    FileValidationException,
    FileSizeException,
    FileTypeException,
)

logger = logging.getLogger(__name__)


class UploadService:
    """Service pour gérer l'upload de fichiers."""
    
    @staticmethod
    def validate_file(file: UploadFile) -> None:
        """
        Valide un fichier uploadé.
        
        Args:
            file: Fichier à valider
        
        Raises:
            FileValidationException: Si validation échoue
            FileSizeException: Si fichier trop volumineux
            FileTypeException: Si type de fichier non autorisé
        """
        # Vérifier extension
        file_ext = Path(file.filename).suffix.lower()
        if file_ext not in settings.allowed_extensions:
            raise FileTypeException(
                f"Extension {file_ext} not allowed. "
                f"Allowed: {settings.allowed_extensions}"
            )
        
        # Vérifier taille (si disponible dans les headers)
        if file.size and file.size > settings.max_file_size:
            raise FileSizeException(
                f"File {file.filename} too large: {file.size} bytes. "
                f"Max: {settings.max_file_size} bytes"
            )
        
        logger.debug(f"File validated: {file.filename}, ext: {file_ext}")
    
    @staticmethod
    async def validate_mime_type(file_path: Path) -> str:
        """
        Valide le type MIME d'un fichier.
        
        Args:
            file_path: Chemin du fichier
        
        Returns:
            Type MIME détecté
        
        Raises:
            FileTypeException: Si type MIME non autorisé
        """
        try:
            # Utiliser magic si disponible, sinon mimetypes
            if USE_MAGIC:
                mime = magic.from_file(str(file_path), mime=True)
            else:
                # Fallback: détecter le MIME à partir de l'extension
                mime, _ = mimetypes.guess_type(str(file_path))
                if not mime:
                    # Si mimetypes ne peut pas deviner, utiliser un défaut basé sur l'extension
                    ext = file_path.suffix.lower()
                    mime_map = {
                        '.pdf': 'application/pdf',
                        '.jpg': 'image/jpeg',
                        '.jpeg': 'image/jpeg',
                        '.png': 'image/png',
                        '.gif': 'image/gif',
                        '.doc': 'application/msword',
                        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        '.xls': 'application/vnd.ms-excel',
                        '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    }
                    mime = mime_map.get(ext, 'application/octet-stream')
            
            if mime not in settings.allowed_mime_types:
                raise FileTypeException(
                    f"MIME type {mime} not allowed. "
                    f"Allowed: {settings.allowed_mime_types}"
                )
            
            return mime
        except FileTypeException:
            raise
        except Exception as e:
            logger.error(f"Error detecting MIME type: {e}")
            # Fallback: assumer PDF si extension correcte
            if file_path.suffix.lower() == ".pdf":
                return "application/pdf"
            raise
    
    @staticmethod
    async def compute_checksum(file_path: Path) -> str:
        """
        Calcule le checksum SHA256 d'un fichier.
        
        Args:
            file_path: Chemin du fichier
        
        Returns:
            Checksum SHA256 (hex)
        """
        sha256 = hashlib.sha256()
        
        with file_path.open("rb") as f:
            while chunk := f.read(8192):
                sha256.update(chunk)
        
        checksum = sha256.hexdigest()
        logger.debug(f"Checksum computed: {file_path.name} -> {checksum}")
        return checksum
    
    @staticmethod
    async def save_file(
        file: UploadFile,
        destination_dir: Path,
        filename: Optional[str] = None
    ) -> tuple[Path, int]:
        """
        Sauvegarde un fichier uploadé.
        
        Args:
            file: Fichier à sauvegarder
            destination_dir: Dossier de destination
            filename: Nom de fichier personnalisé (optionnel)
        
        Returns:
            Tuple (chemin fichier, taille en octets)
        """
        destination_dir.mkdir(parents=True, exist_ok=True)
        
        final_filename = filename or file.filename
        file_path = destination_dir / final_filename
        
        # Écrire le fichier
        total_size = 0
        with file_path.open("wb") as buffer:
            while chunk := await file.read(8192):
                total_size += len(chunk)
                
                # Vérifier taille pendant l'écriture
                if total_size > settings.max_file_size:
                    # Supprimer fichier partiel
                    file_path.unlink(missing_ok=True)
                    raise FileSizeException(
                        f"File {file.filename} exceeds max size during upload"
                    )
                
                buffer.write(chunk)
        
        logger.info(f"File saved: {file_path}, size: {total_size} bytes")
        return file_path, total_size
    
    @staticmethod
    async def upload_documents(
        db: AsyncSession,
        ao_id: str,
        files: List[UploadFile]
    ) -> List[Document]:
        """
        Upload et enregistre plusieurs documents pour un AO.
        
        Args:
            db: Session DB
            ao_id: ID de l'AO
            files: Liste de fichiers à uploader
        
        Returns:
            Liste des documents créés
        
        Raises:
            FileValidationException: Si validation échoue
        """
        # Valider nombre de fichiers
        if len(files) > settings.max_files_per_ao:
            raise FileValidationException(
                f"Too many files: {len(files)}. Max: {settings.max_files_per_ao}"
            )
        
        # Récupérer l'AO
        from app.services.ao_service import AOService
        ao = await AOService.get_ao_by_id(db, ao_id)
        
        # Dossier de destination (utiliser chemin absolu de l'AO)
        input_dir = Path(ao.input_path)
        input_dir.mkdir(parents=True, exist_ok=True)
        
        documents = []
        total_size = 0
        
        for file in files:
            try:
                # Valider fichier
                UploadService.validate_file(file)
                
                # Sauvegarder fichier
                file_path, size = await UploadService.save_file(file, input_dir)
                total_size += size
                
                # Valider MIME type
                mime_type = await UploadService.validate_mime_type(file_path)
                
                # Calculer checksum
                checksum = await UploadService.compute_checksum(file_path)
                
                # Détecter type de document
                doc_type = UploadService.detect_document_type(file.filename)
                
                # Créer enregistrement Document
                # Stocker le chemin complet du fichier
                document = Document(
                    appel_offre_id=ao_id,
                    filename=file_path.name,
                    original_filename=file.filename,
                    filepath=str(file_path),
                    mime_type=mime_type,
                    size_bytes=size,
                    checksum_sha256=checksum,
                    document_type=doc_type,
                )
                
                db.add(document)
                documents.append(document)
                
                logger.info(f"Document uploaded: {file.filename} -> {file_path}")
                
            except Exception as e:
                logger.error(f"Error uploading file {file.filename}: {e}")
                # Nettoyer fichiers partiels
                if 'file_path' in locals() and file_path.exists():
                    file_path.unlink()
                raise
        
        # Mettre à jour métriques AO
        ao.total_documents += len(documents)
        ao.total_size_bytes += total_size
        ao.status = "processing"  # Passer en traitement
        
        await db.flush()
        
        # Log audit
        await AOService.create_audit_log(
            db=db,
            ao_id=ao_id,
            action="documents.uploaded",
            details={
                "count": len(documents),
                "total_size": total_size,
                "filenames": [f.filename for f in files]
            }
        )
        
        logger.info(
            f"Upload completed: {len(documents)} documents, "
            f"total size: {total_size} bytes"
        )
        
        return documents
    
    @staticmethod
    def detect_document_type(filename: str) -> Optional[str]:
        """
        Détecte le type de document depuis le nom de fichier.
        
        Args:
            filename: Nom du fichier
        
        Returns:
            Type détecté (rc, cps, avis, annexe) ou None
        """
        filename_lower = filename.lower()
        
        if "rc" in filename_lower or "reglement" in filename_lower:
            return "rc"
        elif "cps" in filename_lower or "cahier" in filename_lower:
            return "cps"
        elif "avis" in filename_lower:
            return "avis"
        elif "annexe" in filename_lower or "annex" in filename_lower:
            return "annexe"
        
        return None
