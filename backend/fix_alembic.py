"""Script pour réinitialiser la version Alembic."""
import asyncio
from sqlalchemy import text
from app.database import engine


async def fix_alembic_version():
    """Réinitialise la table alembic_version à la révision 9f3e4d2a1b5c."""
    async with engine.begin() as conn:
        # Supprimer toutes les versions
        await conn.execute(text('DELETE FROM alembic_version'))
        
        # Insérer la révision correcte (dernière avant la simplification)
        await conn.execute(text("INSERT INTO alembic_version (version_num) VALUES ('9f3e4d2a1b5c')"))
        
        print("✅ Alembic version réinitialisée à 9f3e4d2a1b5c")
        print("Vous pouvez maintenant exécuter: alembic upgrade head")


if __name__ == "__main__":
    asyncio.run(fix_alembic_version())
