"""
Script de démonstration du système de permissions.

Ce script permet de tester rapidement les fonctionnalités de permissions.
"""
import asyncio
from uuid import uuid4
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.models.user import User
from app.models.ao import AppelOffre
from app.services.permission_service import PermissionService
from app.schemas.permissions import AOPermissionPreset


# Configuration DB
engine = create_engine(str(settings.database_url).replace('+asyncpg', '+psycopg2'))
SessionLocal = sessionmaker(bind=engine)


def create_demo_data():
    """Crée des données de démonstration."""
    db = SessionLocal()
    
    print("🚀 Création des données de démonstration...")
    
    try:
        # Créer un admin
        admin = User(
            id=uuid4(),
            email="admin@example.com",
            name="Admin Demo",
            google_id="google_admin_demo",
            role="admin",
            is_active=True,
            is_approved=True
        )
        db.add(admin)
        
        # Créer des utilisateurs
        user1 = User(
            id=uuid4(),
            email="alice@example.com",
            name="Alice Martin",
            google_id="google_alice",
            role="user",
            is_active=True,
            is_approved=True
        )
        db.add(user1)
        
        user2 = User(
            id=uuid4(),
            email="bob@example.com",
            name="Bob Dupont",
            google_id="google_bob",
            role="user",
            is_active=True,
            is_approved=True
        )
        db.add(user2)
        
        user3 = User(
            id=uuid4(),
            email="charlie@example.com",
            name="Charlie Leroy",
            google_id="google_charlie",
            role="user",
            is_active=True,
            is_approved=True
        )
        db.add(user3)
        
        db.commit()
        
        print(f"✅ Admin créé : {admin.email}")
        print(f"✅ Utilisateur 1 créé : {user1.email}")
        print(f"✅ Utilisateur 2 créé : {user2.email}")
        print(f"✅ Utilisateur 3 créé : {user3.email}")
        
        # Créer des AO
        ao1 = AppelOffre(
            id=str(uuid4()),
            ao_number="AO-2026-001",
            status="completed",
            business_status="en_cours",
            input_path="/data/input/ao1.pdf",
            total_documents=5
        )
        db.add(ao1)
        
        ao2 = AppelOffre(
            id=str(uuid4()),
            ao_number="AO-2026-002",
            status="completed",
            business_status="brouillon",
            input_path="/data/input/ao2.pdf",
            total_documents=3
        )
        db.add(ao2)
        
        ao3 = AppelOffre(
            id=str(uuid4()),
            ao_number="AO-2026-003",
            status="completed",
            business_status="soumis",
            input_path="/data/input/ao3.pdf",
            total_documents=7
        )
        db.add(ao3)
        
        db.commit()
        
        print(f"✅ AO créé : {ao1.ao_number}")
        print(f"✅ AO créé : {ao2.ao_number}")
        print(f"✅ AO créé : {ao3.ao_number}")
        
        # Affecter des permissions
        print("\n📋 Affectation des permissions...")
        
        # Alice : Viewer sur AO1, Editor Admin sur AO2
        perm1 = PermissionService.create_permission_from_preset(
            db, user1.id, ao1.id, AOPermissionPreset.VIEWER, admin.id,
            notes="Consultation simple"
        )
        print(f"  ✓ {user1.name} → {ao1.ao_number} : VIEWER")
        
        perm2 = PermissionService.create_permission_from_preset(
            db, user1.id, ao2.id, AOPermissionPreset.EDITOR_ADMIN, admin.id,
            notes="Responsable enveloppe administrative"
        )
        print(f"  ✓ {user1.name} → {ao2.ao_number} : EDITOR_ADMIN")
        
        # Bob : Editor Tech sur AO1, Editor Full sur AO3
        perm3 = PermissionService.create_permission_from_preset(
            db, user2.id, ao1.id, AOPermissionPreset.EDITOR_TECH, admin.id,
            notes="Expert technique"
        )
        print(f"  ✓ {user2.name} → {ao1.ao_number} : EDITOR_TECH")
        
        perm4 = PermissionService.create_permission_from_preset(
            db, user2.id, ao3.id, AOPermissionPreset.EDITOR_FULL, admin.id,
            notes="Chef de projet"
        )
        print(f"  ✓ {user2.name} → {ao3.ao_number} : EDITOR_FULL")
        
        # Charlie : Editor Finance sur AO2, Manager sur AO3
        perm5 = PermissionService.create_permission_from_preset(
            db, user3.id, ao2.id, AOPermissionPreset.EDITOR_FINANCE, admin.id,
            notes="Responsable financier"
        )
        print(f"  ✓ {user3.name} → {ao2.ao_number} : EDITOR_FINANCE")
        
        perm6 = PermissionService.create_permission_from_preset(
            db, user3.id, ao3.id, AOPermissionPreset.MANAGER, admin.id,
            notes="Manager du projet"
        )
        print(f"  ✓ {user3.name} → {ao3.ao_number} : MANAGER")
        
        print("\n✨ Données de démonstration créées avec succès !")
        print("\n📊 Résumé des permissions :")
        print(f"\n{user1.name} ({user1.email}) :")
        print(f"  • {ao1.ao_number} : Viewer (lecture seule)")
        print(f"  • {ao2.ao_number} : Éditeur Admin (enveloppe administrative)")
        
        print(f"\n{user2.name} ({user2.email}) :")
        print(f"  • {ao1.ao_number} : Éditeur Tech (enveloppe technique)")
        print(f"  • {ao3.ao_number} : Éditeur Full (toutes les enveloppes)")
        
        print(f"\n{user3.name} ({user3.email}) :")
        print(f"  • {ao2.ao_number} : Éditeur Finance (enveloppe financière)")
        print(f"  • {ao3.ao_number} : Manager (droits complets)")
        
        print(f"\n🔑 Admin : {admin.email}")
        print("   Accès complet à tous les AO")
        
    except Exception as e:
        print(f"❌ Erreur : {e}")
        db.rollback()
        raise
    finally:
        db.close()


def test_permissions():
    """Teste les vérifications de permissions."""
    db = SessionLocal()
    
    print("\n🧪 Tests des vérifications de permissions...")
    
    try:
        # Récupérer un utilisateur et un AO
        user = db.query(User).filter(User.email == "alice@example.com").first()
        ao = db.query(AppelOffre).filter(AppelOffre.ao_number == "AO-2026-001").first()
        
        if not user or not ao:
            print("❌ Données de test non trouvées. Exécutez d'abord create_demo_data()")
            return
        
        # Test 1 : Accès à l'AO
        can_access = PermissionService.user_can_access_ao(db, user.id, ao.id)
        print(f"\n1. {user.name} peut accéder à {ao.ao_number} ? {'✅ Oui' if can_access else '❌ Non'}")
        
        # Test 2 : Édition de l'enveloppe administrative
        from app.schemas.permissions import EnvelopeType
        can_edit_admin = PermissionService.user_can_edit_envelope(
            db, user.id, ao.id, EnvelopeType.ADMINISTRATIVE
        )
        print(f"2. {user.name} peut modifier l'enveloppe administrative ? {'✅ Oui' if can_edit_admin else '❌ Non'}")
        
        # Test 3 : Édition de l'enveloppe technique
        can_edit_tech = PermissionService.user_can_edit_envelope(
            db, user.id, ao.id, EnvelopeType.TECHNIQUE
        )
        print(f"3. {user.name} peut modifier l'enveloppe technique ? {'✅ Oui' if can_edit_tech else '❌ Non'}")
        
        # Test 4 : Lister les AO de l'utilisateur
        user_aos = PermissionService.get_user_aos(db, user.id)
        print(f"\n4. AO accessibles par {user.name} :")
        for perm in user_aos:
            ao_detail = db.query(AppelOffre).filter(AppelOffre.id == perm.ao_id).first()
            print(f"   • {ao_detail.ao_number}")
        
    except Exception as e:
        print(f"❌ Erreur : {e}")
    finally:
        db.close()


def show_menu():
    """Affiche le menu principal."""
    print("\n" + "="*60)
    print("  SYSTÈME DE PERMISSIONS - MENU DEMO")
    print("="*60)
    print("\n1. Créer les données de démonstration")
    print("2. Tester les vérifications de permissions")
    print("3. Afficher toutes les permissions")
    print("4. Quitter")
    print("\n" + "="*60)


def show_all_permissions():
    """Affiche toutes les permissions dans la base."""
    db = SessionLocal()
    
    print("\n📋 Liste de toutes les permissions :")
    print("-" * 80)
    
    try:
        from app.models.ao_user_permission import AOUserPermission
        
        permissions = db.query(AOUserPermission).all()
        
        if not permissions:
            print("Aucune permission trouvée.")
            return
        
        for perm in permissions:
            user = db.query(User).filter(User.id == perm.user_id).first()
            ao = db.query(AppelOffre).filter(AppelOffre.id == perm.ao_id).first()
            
            print(f"\n👤 {user.name if user else 'Unknown'} → 📄 {ao.ao_number if ao else 'Unknown'}")
            print(f"   Peut voir: {'✓' if perm.can_view else '✗'}")
            print(f"   Éditer Admin: {'✓' if perm.can_edit_administrative else '✗'}")
            print(f"   Éditer Tech: {'✓' if perm.can_edit_technique else '✗'}")
            print(f"   Éditer Finance: {'✓' if perm.can_edit_financiere else '✗'}")
            print(f"   Notes: {perm.notes or 'N/A'}")
            if perm.revoked_at:
                print(f"   ⚠️  Révoquée le {perm.revoked_at}")
        
    except Exception as e:
        print(f"❌ Erreur : {e}")
    finally:
        db.close()


def main():
    """Point d'entrée principal."""
    while True:
        show_menu()
        choice = input("\nVotre choix : ").strip()
        
        if choice == "1":
            create_demo_data()
        elif choice == "2":
            test_permissions()
        elif choice == "3":
            show_all_permissions()
        elif choice == "4":
            print("\n👋 Au revoir !")
            break
        else:
            print("❌ Choix invalide. Veuillez réessayer.")
        
        input("\nAppuyez sur Entrée pour continuer...")


if __name__ == "__main__":
    main()
