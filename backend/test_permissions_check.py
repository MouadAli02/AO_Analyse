"""Script pour tester rapidement les permissions."""
import asyncio
from sqlalchemy import select
from app.database import AsyncSessionLocal
from app.models.user import User
from app.models.ao_user_permission import AOUserPermission

async def test_permissions():
    async with AsyncSessionLocal() as db:
        # Lister tous les utilisateurs
        result = await db.execute(select(User))
        users = result.scalars().all()
        
        print("\n=== UTILISATEURS ===")
        for user in users:
            print(f"- {user.email} (ID: {user.id}, Role: {user.role}, Active: {user.is_active}, Approved: {user.is_approved})")
        
        # Lister toutes les permissions
        result = await db.execute(
            select(AOUserPermission).where(AOUserPermission.revoked_at.is_(None))
        )
        permissions = result.scalars().all()
        
        print("\n=== PERMISSIONS ACTIVES ===")
        for perm in permissions:
            print(f"\nUtilisateur ID: {perm.user_id}")
            print(f"AO ID: {perm.ao_id}")
            print(f"  - Peut voir: {perm.can_view}")
            print(f"  - Peut éditer admin: {perm.can_edit_administrative}")
            print(f"  - Peut éditer technique: {perm.can_edit_technique}")
            print(f"  - Peut éditer financière: {perm.can_edit_financiere}")
            print(f"  - Peut changer statut: {perm.can_change_status}")
            print(f"  - Notes: {perm.notes}")

if __name__ == "__main__":
    import sys
    sys.path.insert(0, r'C:\Users\HP\Desktop\agent ocr_ai\backend')
    asyncio.run(test_permissions())
