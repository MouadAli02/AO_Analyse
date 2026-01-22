import asyncio
from sqlalchemy import select, update
from app.database import AsyncSessionLocal
from app.models.user import User

async def fix_inactive_users():
    async with AsyncSessionLocal() as db:
        # Réactiver tous les utilisateurs approuvés qui sont inactifs
        result = await db.execute(
            update(User)
            .where(User.is_approved == True, User.is_active == False)
            .values(is_active=True)
        )
        await db.commit()
        print(f'{result.rowcount} utilisateur(s) réactivé(s)')

if __name__ == '__main__':
    import sys
    sys.path.insert(0, 'C:/Users/HP/Desktop/agent ocr_ai/backend')
    asyncio.run(fix_inactive_users())
