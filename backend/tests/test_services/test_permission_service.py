"""Tests pour le système de permissions par AO."""
import pytest
from uuid import uuid4
from datetime import datetime
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.ao import AppelOffre
from app.models.ao_user_permission import AOUserPermission
from app.services.permission_service import PermissionService
from app.schemas.permissions import (
    AOPermissionCreate,
    AOPermissionPreset,
    EnvelopeType,
)


@pytest.fixture
def admin_user(db: Session):
    """Crée un utilisateur admin."""
    user = User(
        id=uuid4(),
        email="admin@test.com",
        name="Admin Test",
        google_id="google_admin_123",
        role="admin",
        is_active=True,
        is_approved=True
    )
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def regular_user(db: Session):
    """Crée un utilisateur standard."""
    user = User(
        id=uuid4(),
        email="user@test.com",
        name="User Test",
        google_id="google_user_123",
        role="user",
        is_active=True,
        is_approved=True
    )
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def test_ao(db: Session):
    """Crée un AO de test."""
    ao = AppelOffre(
        id=str(uuid4()),
        ao_number="AO-TEST-001",
        status="completed",
        business_status="en_cours",
        input_path="/data/input/test.pdf",
        created_at=datetime.utcnow()
    )
    db.add(ao)
    db.commit()
    return ao


class TestPermissionService:
    """Tests du service de permissions."""
    
    def test_create_permission(self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre):
        """Test de création d'une permission."""
        permission_data = AOPermissionCreate(
            user_id=regular_user.id,
            ao_id=test_ao.id,
            can_view=True,
            can_edit_administrative=True,
            can_edit_technique=False,
            can_edit_financiere=False,
            notes="Test permission"
        )
        
        permission = PermissionService.create_permission(
            db, permission_data, admin_user.id
        )
        
        assert permission.user_id == regular_user.id
        assert permission.ao_id == test_ao.id
        assert permission.can_view is True
        assert permission.can_edit_administrative is True
        assert permission.can_edit_technique is False
        assert permission.granted_by == admin_user.id
    
    def test_create_permission_with_preset_viewer(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de création avec preset viewer."""
        permission = PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.VIEWER,
            admin_user.id
        )
        
        assert permission.can_view is True
        assert permission.can_edit_administrative is False
        assert permission.can_edit_technique is False
        assert permission.can_edit_financiere is False
        assert permission.can_export is True
    
    def test_create_permission_with_preset_editor_admin(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de création avec preset editor_admin."""
        permission = PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.EDITOR_ADMIN,
            admin_user.id
        )
        
        assert permission.can_view is True
        assert permission.can_edit_administrative is True
        assert permission.can_edit_technique is False
        assert permission.can_edit_financiere is False
        assert permission.can_upload_documents is True
    
    def test_user_can_access_ao(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de vérification d'accès à un AO."""
        # Créer une permission
        PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.VIEWER,
            admin_user.id
        )
        
        # Vérifier l'accès
        can_access = PermissionService.user_can_access_ao(
            db, regular_user.id, test_ao.id
        )
        
        assert can_access is True
    
    def test_user_cannot_access_unassigned_ao(
        self, db: Session, regular_user: User, test_ao: AppelOffre
    ):
        """Test qu'un utilisateur ne peut pas accéder à un AO non affecté."""
        can_access = PermissionService.user_can_access_ao(
            db, regular_user.id, test_ao.id
        )
        
        assert can_access is False
    
    def test_user_can_edit_envelope(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de vérification de permission d'édition d'enveloppe."""
        # Créer une permission avec droit d'édition administrative
        PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.EDITOR_ADMIN,
            admin_user.id
        )
        
        # Vérifier les permissions
        can_edit_admin = PermissionService.user_can_edit_envelope(
            db, regular_user.id, test_ao.id, EnvelopeType.ADMINISTRATIVE
        )
        can_edit_tech = PermissionService.user_can_edit_envelope(
            db, regular_user.id, test_ao.id, EnvelopeType.TECHNIQUE
        )
        
        assert can_edit_admin is True
        assert can_edit_tech is False
    
    def test_revoke_permission(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de révocation d'une permission."""
        # Créer une permission
        permission = PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.VIEWER,
            admin_user.id
        )
        
        # Révoquer la permission
        revoked = PermissionService.revoke_permission(db, permission.id)
        
        assert revoked.revoked_at is not None
        assert revoked.is_active() is False
    
    def test_get_ao_permissions(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de récupération des permissions d'un AO."""
        # Créer plusieurs permissions
        user2 = User(
            id=uuid4(),
            email="user2@test.com",
            name="User 2",
            google_id="google_user_456",
            role="user",
            is_active=True,
            is_approved=True
        )
        db.add(user2)
        db.commit()
        
        PermissionService.create_permission_from_preset(
            db, regular_user.id, test_ao.id, AOPermissionPreset.VIEWER, admin_user.id
        )
        PermissionService.create_permission_from_preset(
            db, user2.id, test_ao.id, AOPermissionPreset.EDITOR_ADMIN, admin_user.id
        )
        
        # Récupérer toutes les permissions
        permissions = PermissionService.get_ao_permissions(db, test_ao.id)
        
        assert len(permissions) == 2
    
    def test_get_user_aos(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de récupération des AO d'un utilisateur."""
        # Créer un deuxième AO
        ao2 = AppelOffre(
            id=str(uuid4()),
            ao_number="AO-TEST-002",
            status="completed",
            business_status="en_cours",
            input_path="/data/input/test2.pdf",
            created_at=datetime.utcnow()
        )
        db.add(ao2)
        db.commit()
        
        # Affecter les deux AO à l'utilisateur
        PermissionService.create_permission_from_preset(
            db, regular_user.id, test_ao.id, AOPermissionPreset.VIEWER, admin_user.id
        )
        PermissionService.create_permission_from_preset(
            db, regular_user.id, ao2.id, AOPermissionPreset.EDITOR_ADMIN, admin_user.id
        )
        
        # Récupérer les AO de l'utilisateur
        permissions = PermissionService.get_user_aos(db, regular_user.id)
        
        assert len(permissions) == 2
        ao_ids = [p.ao_id for p in permissions]
        assert test_ao.id in ao_ids
        assert ao2.id in ao_ids
    
    def test_duplicate_permission_fails(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test qu'on ne peut pas créer deux permissions pour le même user/AO."""
        # Créer une première permission
        PermissionService.create_permission_from_preset(
            db, regular_user.id, test_ao.id, AOPermissionPreset.VIEWER, admin_user.id
        )
        
        # Tenter de créer une deuxième permission (doit échouer)
        with pytest.raises(Exception):  # HTTPException en production
            PermissionService.create_permission_from_preset(
                db, regular_user.id, test_ao.id, AOPermissionPreset.EDITOR_ADMIN, admin_user.id
            )


class TestPermissionChecks:
    """Tests des vérifications de permissions."""
    
    def test_check_permission_success(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de vérification de permission réussie."""
        PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.EDITOR_ADMIN,
            admin_user.id
        )
        
        has_perm = PermissionService.check_permission(
            db,
            regular_user.id,
            test_ao.id,
            "can_edit_administrative",
            raise_exception=False
        )
        
        assert has_perm is True
    
    def test_check_permission_failure(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test de vérification de permission échouée."""
        PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.VIEWER,
            admin_user.id
        )
        
        has_perm = PermissionService.check_permission(
            db,
            regular_user.id,
            test_ao.id,
            "can_edit_administrative",
            raise_exception=False
        )
        
        assert has_perm is False
    
    def test_check_permission_raises_exception(
        self, db: Session, admin_user: User, regular_user: User, test_ao: AppelOffre
    ):
        """Test que la vérification lève une exception si demandé."""
        PermissionService.create_permission_from_preset(
            db,
            regular_user.id,
            test_ao.id,
            AOPermissionPreset.VIEWER,
            admin_user.id
        )
        
        with pytest.raises(Exception):  # HTTPException en production
            PermissionService.check_permission(
                db,
                regular_user.id,
                test_ao.id,
                "can_edit_administrative",
                raise_exception=True
            )
