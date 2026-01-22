"""Script pour vérifier la structure simplifiée de la table ao_user_permissions."""
import asyncio
from sqlalchemy import text
from app.database import engine


async def check_simplified_permissions():
    """Vérifie que la migration a bien simplifié les permissions."""
    async with engine.begin() as conn:
        # Récupérer les colonnes de la table
        result = await conn.execute(text("""
            SELECT column_name, data_type
            FROM information_schema.columns
            WHERE table_name = 'ao_user_permissions'
            ORDER BY ordinal_position
        """))
        
        columns = result.fetchall()
        col_names = [col[0] for col in columns]
        
        print("\n=== Structure de la table ao_user_permissions ===\n")
        
        # Vérifier les colonnes attendues
        expected_present = ['can_view', 'can_edit']
        expected_absent = [
            'can_edit_administrative', 
            'can_edit_technique', 
            'can_edit_financiere',
            'can_upload_documents',
            'can_delete_documents',
            'can_change_status',
            'can_view_documents',
            'can_export'
        ]
        
        print("Colonnes de permission attendues:")
        for col in expected_present:
            status = "OK - Present" if col in col_names else "ERREUR - Absent"
            print(f"  {col}: {status}")
        
        print("\nColonnes anciennes (doivent etre supprimees):")
        for col in expected_absent:
            status = "OK - Supprime" if col not in col_names else "ERREUR - Encore present"
            print(f"  {col}: {status}")
        
        # Compter les permissions
        result = await conn.execute(text("""
            SELECT COUNT(*) FROM ao_user_permissions
        """))
        count = result.scalar()
        
        print(f"\n=== Permissions dans la table: {count} ===")
        
        if count > 0:
            # Afficher quelques exemples
            result = await conn.execute(text("""
                SELECT user_id, ao_id, can_view, can_edit, granted_at
                FROM ao_user_permissions
                LIMIT 3
            """))
            
            perms = result.fetchall()
            print("\nExemples de permissions:")
            for p in perms:
                print(f"  User {str(p[0])[:8]}... | AO {str(p[1])[:8]}... | View: {p[2]} | Edit: {p[3]} | Granted: {p[4]}")


if __name__ == "__main__":
    asyncio.run(check_simplified_permissions())
