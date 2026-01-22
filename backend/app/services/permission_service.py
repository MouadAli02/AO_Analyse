"""Service pour gérer les permissions des utilisateurs sur les AO."""
from datetime import datetime
from typing import Optional, List
from uuid import UUID
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_
from fastapi import HTTPException, status

from app.models.ao_user_permission import AOUserPermission
from app.models.user import User
from app.models.ao import AppelOffre
from app.schemas.permissions import (
    AOPermissionCreate,
    AOPermissionUpdate,
    AOPermissionPreset,
    PERMISSION_PRESETS,
    EnvelopeType,
)


class PermissionService:
    """Service pour gérer les permissions utilisateur sur les AO."""
    
    @staticmethod
    def create_permission(
        db: Session,
        permission_data: AOPermissionCreate,
        granted_by_user_id: UUID
    ) -> AOUserPermission:
        """
        Crée une nouvelle permission pour un utilisateur sur un AO.
        
        Args:
            db: Session de base de données
            permission_data: Données de la permission
            granted_by_user_id: ID de l'admin qui accorde la permission
            
        Returns:
            AOUserPermission créée
        """
        # Vérifier que l'utilisateur existe
        user = db.query(User).filter(User.id == permission_data.user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Utilisateur {permission_data.user_id} non trouvé"
            )
        
        # Vérifier que l'AO existe
        ao = db.query(AppelOffre).filter(AppelOffre.id == permission_data.ao_id).first()
        if not ao:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"AO {permission_data.ao_id} non trouvé"
            )
        
        # Vérifier si une permission existe déjà
        existing = db.query(AOUserPermission).filter(
            and_(
                AOUserPermission.user_id == permission_data.user_id,
                AOUserPermission.ao_id == permission_data.ao_id,
                AOUserPermission.revoked_at.is_(None)
            )
        ).first()
        
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Une permission existe déjà pour cet utilisateur sur cet AO"
            )
        
        # Créer la permission
        permission = AOUserPermission(
            user_id=permission_data.user_id,
            ao_id=permission_data.ao_id,
            can_view=permission_data.can_view,
            can_edit_administrative=permission_data.can_edit_administrative,
            can_edit_technique=permission_data.can_edit_technique,
            can_edit_financiere=permission_data.can_edit_financiere,
            can_view_documents=permission_data.can_view_documents,
            can_upload_documents=permission_data.can_upload_documents,
            can_delete_documents=permission_data.can_delete_documents,
            can_change_status=permission_data.can_change_status,
            can_export=permission_data.can_export,
            notes=permission_data.notes,
            granted_by=granted_by_user_id,
        )
        
        db.add(permission)
        db.commit()
        db.refresh(permission)
        
        return permission
    
    @staticmethod
    def create_permission_from_preset(
        db: Session,
        user_id: UUID,
        ao_id: str,
        preset: AOPermissionPreset,
        granted_by_user_id: UUID,
        notes: Optional[str] = None
    ) -> AOUserPermission:
        """
        Crée une permission en utilisant un preset prédéfini.
        
        Args:
            db: Session de base de données
            user_id: ID de l'utilisateur
            ao_id: ID de l'AO
            preset: Preset de permissions
            granted_by_user_id: ID de l'admin
            notes: Notes optionnelles
            
        Returns:
            AOUserPermission créée
        """
        preset_perms = PERMISSION_PRESETS[preset]
        
        permission_data = AOPermissionCreate(
            user_id=user_id,
            ao_id=ao_id,
            notes=notes or f"Preset: {preset.value}",
            **preset_perms
        )
        
        return PermissionService.create_permission(db, permission_data, granted_by_user_id)
    
    @staticmethod
    def update_permission(
        db: Session,
        permission_id: UUID,
        update_data: AOPermissionUpdate
    ) -> AOUserPermission:
        """Met à jour une permission existante."""
        permission = db.query(AOUserPermission).filter(
            AOUserPermission.id == permission_id
        ).first()
        
        if not permission:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Permission non trouvée"
            )
        
        if permission.revoked_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cette permission a été révoquée"
            )
        
        # Mettre à jour les champs
        for field, value in update_data.model_dump(exclude_unset=True).items():
            setattr(permission, field, value)
        
        permission.updated_at = datetime.utcnow()
        
        db.commit()
        db.refresh(permission)
        
        return permission
    
    @staticmethod
    def revoke_permission(db: Session, permission_id: UUID) -> AOUserPermission:
        """Révoque une permission."""
        permission = db.query(AOUserPermission).filter(
            AOUserPermission.id == permission_id
        ).first()
        
        if not permission:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Permission non trouvée"
            )
        
        if permission.revoked_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cette permission est déjà révoquée"
            )
        
        permission.revoked_at = datetime.utcnow()
        
        db.commit()
        db.refresh(permission)
        
        return permission
    
    @staticmethod
    def get_user_permission(
        db: Session,
        user_id: UUID,
        ao_id: str
    ) -> Optional[AOUserPermission]:
        """Récupère la permission d'un utilisateur sur un AO spécifique."""
        return db.query(AOUserPermission).filter(
            and_(
                AOUserPermission.user_id == user_id,
                AOUserPermission.ao_id == ao_id,
                AOUserPermission.revoked_at.is_(None)
            )
        ).first()
    
    @staticmethod
    def get_ao_permissions(
        db: Session,
        ao_id: str,
        include_revoked: bool = False
    ) -> List[AOUserPermission]:
        """Récupère toutes les permissions pour un AO."""
        query = db.query(AOUserPermission).options(
            joinedload(AOUserPermission.user),
            joinedload(AOUserPermission.granted_by_user)
        ).filter(AOUserPermission.ao_id == ao_id)
        
        if not include_revoked:
            query = query.filter(AOUserPermission.revoked_at.is_(None))
        
        return query.all()
    
    @staticmethod
    def get_user_aos(
        db: Session,
        user_id: UUID,
        include_revoked: bool = False
    ) -> List[AOUserPermission]:
        """Récupère tous les AO accessibles par un utilisateur."""
        query = db.query(AOUserPermission).options(
            joinedload(AOUserPermission.ao)
        ).filter(AOUserPermission.user_id == user_id)
        
        if not include_revoked:
            query = query.filter(AOUserPermission.revoked_at.is_(None))
        
        return query.all()
    
    @staticmethod
    def user_can_access_ao(db: Session, user_id: UUID, ao_id: str) -> bool:
        """Vérifie si un utilisateur peut accéder à un AO."""
        permission = PermissionService.get_user_permission(db, user_id, ao_id)
        return permission is not None and permission.can_view
    
    @staticmethod
    def user_can_edit_envelope(
        db: Session,
        user_id: UUID,
        ao_id: str,
        envelope_type: EnvelopeType
    ) -> bool:
        """Vérifie si un utilisateur peut modifier une enveloppe spécifique."""
        permission = PermissionService.get_user_permission(db, user_id, ao_id)
        
        if not permission:
            return False
        
        if envelope_type == EnvelopeType.ADMINISTRATIVE:
            return permission.can_edit_administrative
        elif envelope_type == EnvelopeType.TECHNIQUE:
            return permission.can_edit_technique
        elif envelope_type == EnvelopeType.FINANCIERE:
            return permission.can_edit_financiere
        
        return False
    
    @staticmethod
    def check_permission(
        db: Session,
        user_id: UUID,
        ao_id: str,
        permission_name: str,
        raise_exception: bool = True
    ) -> bool:
        """
        Vérifie si un utilisateur a une permission spécifique.
        
        Args:
            db: Session de base de données
            user_id: ID de l'utilisateur
            ao_id: ID de l'AO
            permission_name: Nom de la permission (ex: "can_edit_administrative")
            raise_exception: Si True, lève une exception si la permission est refusée
            
        Returns:
            True si l'utilisateur a la permission, False sinon
        """
        permission = PermissionService.get_user_permission(db, user_id, ao_id)
        
        if not permission:
            if raise_exception:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Vous n'avez pas accès à cet AO"
                )
            return False
        
        has_perm = getattr(permission, permission_name, False)
        
        if not has_perm and raise_exception:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Vous n'avez pas la permission '{permission_name}' sur cet AO"
            )
        
        return has_perm
    
    @staticmethod
    def bulk_assign_users(
        db: Session,
        ao_id: str,
        user_ids: List[UUID],
        preset: AOPermissionPreset,
        granted_by_user_id: UUID,
        notes: Optional[str] = None
    ) -> List[AOUserPermission]:
        """Assigne plusieurs utilisateurs à un AO avec le même preset."""
        permissions = []
        
        for user_id in user_ids:
            try:
                perm = PermissionService.create_permission_from_preset(
                    db, user_id, ao_id, preset, granted_by_user_id, notes
                )
                permissions.append(perm)
            except HTTPException as e:
                # Continue même si un utilisateur échoue
                print(f"Erreur lors de l'affectation de {user_id}: {e.detail}")
                continue
        
        return permissions
