"""Script pour supprimer la table ao_user_permissions."""
import asyncio
from sqlalchemy import text
from app.database import engine


async def drop_table():
    """Supprime la table ao_user_permissions si elle existe."""
    async with engine.begin() as conn:
        await conn.execute(text('DROP TABLE IF EXISTS ao_user_permissions CASCADE'))
        print("✅ Table ao_user_permissions supprimée")


if __name__ == "__main__":
    asyncio.run(drop_table())
