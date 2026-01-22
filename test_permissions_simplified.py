"""
Script de test pour valider le système de permissions simplifié.
"""
import asyncio
import sys
from pathlib import Path

# Ajouter le dossier backend au path
backend_path = Path(__file__).parent / "backend"
sys.path.insert(0, str(backend_path))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import async_session
from app.models.ao_user_permission import AOUserPermission
from app.models.user import User
from app.models.appel_offre import AppelOffre


async def test_permissions_structure():
    """Teste que la structure des permissions est correcte."""
    print("🔍 Test de la structure des permissions...")
    
    async with async_session() as db:
        # Récupérer une permission
        result = await db.execute(select(AOUserPermission).limit(1))
        perm = result.scalar_one_or_none()
        
        if not perm:
            print("⚠️  Aucune permission trouvée dans la base")
            return False
        
        # Vérifier que les nouveaux champs existent
        assert hasattr(perm, 'can_view'), "❌ Champ 'can_view' manquant"
        assert hasattr(perm, 'can_edit'), "❌ Champ 'can_edit' manquant"
        
        # Vérifier que les anciens champs n'existent plus
        assert not hasattr(perm, 'can_edit_administrative'), "❌ Ancien champ 'can_edit_administrative' encore présent"
        assert not hasattr(perm, 'can_edit_technique'), "❌ Ancien champ 'can_edit_technique' encore présent"
        assert not hasattr(perm, 'can_edit_financiere'), "❌ Ancien champ 'can_edit_financiere' encore présent"
        
        print(f"✅ Structure des permissions correcte")
        print(f"   - can_view: {perm.can_view}")
        print(f"   - can_edit: {perm.can_edit}")
        return True


async def test_permissions_count():
    """Compte les permissions dans la base."""
    print("\n📊 Comptage des permissions...")
    
    async with async_session() as db:
        # Compter toutes les permissions
        result = await db.execute(select(AOUserPermission))
        all_perms = result.scalars().all()
        
        # Compter par type
        view_only = sum(1 for p in all_perms if p.can_view and not p.can_edit)
        editors = sum(1 for p in all_perms if p.can_edit)
        no_access = sum(1 for p in all_perms if not p.can_view)
        
        print(f"✅ Total: {len(all_perms)} permissions")
        print(f"   - Lecture seule (viewer): {view_only}")
        print(f"   - Avec édition (editor): {editors}")
        print(f"   - Sans accès: {no_access}")
        
        return len(all_perms) > 0


async def test_user_permissions():
    """Teste les permissions pour un utilisateur."""
    print("\n👤 Test des permissions utilisateur...")
    
    async with async_session() as db:
        # Récupérer un utilisateur avec des permissions
        result = await db.execute(
            select(User)
            .join(AOUserPermission, User.id == AOUserPermission.user_id)
            .limit(1)
        )
        user = result.scalar_one_or_none()
        
        if not user:
            print("⚠️  Aucun utilisateur avec permissions trouvé")
            return False
        
        # Récupérer ses permissions
        perm_result = await db.execute(
            select(AOUserPermission)
            .where(AOUserPermission.user_id == user.id)
        )
        perms = perm_result.scalars().all()
        
        print(f"✅ Utilisateur: {user.email}")
        print(f"   - Nombre de permissions: {len(perms)}")
        
        for i, perm in enumerate(perms, 1):
            ao_result = await db.execute(
                select(AppelOffre).where(AppelOffre.id == perm.ao_id)
            )
            ao = ao_result.scalar_one_or_none()
            ao_name = ao.ao_number if ao else perm.ao_id
            
            print(f"   - Permission {i}: AO {ao_name}")
            print(f"     - can_view: {perm.can_view}")
            print(f"     - can_edit: {perm.can_edit}")
            print(f"     - Type: {'✏️  Editor' if perm.can_edit else '👁️  Viewer'}")
        
        return True


async def test_permission_method():
    """Teste la méthode has_any_edit_permission()."""
    print("\n🔧 Test de la méthode has_any_edit_permission()...")
    
    async with async_session() as db:
        result = await db.execute(select(AOUserPermission).limit(5))
        perms = result.scalars().all()
        
        for perm in perms:
            has_edit = perm.has_any_edit_permission()
            expected = perm.can_edit
            
            if has_edit != expected:
                print(f"❌ Erreur pour permission {perm.id}")
                print(f"   - has_any_edit_permission(): {has_edit}")
                print(f"   - can_edit: {expected}")
                return False
        
        print(f"✅ Méthode has_any_edit_permission() fonctionne correctement")
        return True


async def main():
    """Fonction principale."""
    print("=" * 60)
    print("🚀 Tests du Système de Permissions Simplifié")
    print("=" * 60)
    
    results = []
    
    # Test 1: Structure
    try:
        results.append(await test_permissions_structure())
    except Exception as e:
        print(f"❌ Erreur lors du test de structure: {e}")
        results.append(False)
    
    # Test 2: Comptage
    try:
        results.append(await test_permissions_count())
    except Exception as e:
        print(f"❌ Erreur lors du comptage: {e}")
        results.append(False)
    
    # Test 3: Permissions utilisateur
    try:
        results.append(await test_user_permissions())
    except Exception as e:
        print(f"❌ Erreur lors du test utilisateur: {e}")
        results.append(False)
    
    # Test 4: Méthode
    try:
        results.append(await test_permission_method())
    except Exception as e:
        print(f"❌ Erreur lors du test de méthode: {e}")
        results.append(False)
    
    # Résumé
    print("\n" + "=" * 60)
    passed = sum(results)
    total = len(results)
    
    if passed == total:
        print(f"✅ TOUS LES TESTS RÉUSSIS ({passed}/{total})")
        print("=" * 60)
        return 0
    else:
        print(f"⚠️  CERTAINS TESTS ONT ÉCHOUÉ ({passed}/{total})")
        print("=" * 60)
        return 1


if __name__ == "__main__":
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
