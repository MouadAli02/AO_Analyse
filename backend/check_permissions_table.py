"""Script pour vérifier la structure de la table ao_user_permissions."""
import asyncio
from sqlalchemy import text
from app.database import engine


async def check_table():
    """Vérifie que la table ao_user_permissions existe avec les bons types."""
    async with engine.begin() as conn:
        # Vérifier que la table existe
        result = await conn.execute(text("""
            SELECT column_name, data_type, character_maximum_length
            FROM information_schema.columns
            WHERE table_name = 'ao_user_permissions'
            ORDER BY ordinal_position
        """))
        
        columns = result.fetchall()
        
        if not columns:
            print("❌ La table ao_user_permissions n'existe pas")
            return
        
        print("✅ Table ao_user_permissions créée avec succès\n")
        print("Colonnes :")
        print("-" * 60)
        for col_name, data_type, max_length in columns:
            length_info = f" ({max_length})" if max_length else ""
            print(f"  {col_name:<30} {data_type}{length_info}")
        
        print("\n" + "-" * 60)
        
        # Vérifier les foreign keys
        result = await conn.execute(text("""
            SELECT
                tc.constraint_name,
                kcu.column_name,
                ccu.table_name AS foreign_table_name,
                ccu.column_name AS foreign_column_name
            FROM information_schema.table_constraints AS tc
            JOIN information_schema.key_column_usage AS kcu
                ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage AS ccu
                ON ccu.constraint_name = tc.constraint_name
            WHERE tc.table_name = 'ao_user_permissions'
                AND tc.constraint_type = 'FOREIGN KEY'
        """))
        
        fks = result.fetchall()
        
        if fks:
            print("\nForeign Keys :")
            print("-" * 60)
            for fk_name, col_name, ref_table, ref_col in fks:
                print(f"  {col_name} → {ref_table}.{ref_col}")
        
        # Vérifier le type exact de ao_id
        result = await conn.execute(text("""
            SELECT 
                pg_catalog.format_type(a.atttypid, a.atttypmod) as data_type
            FROM pg_catalog.pg_attribute a
            WHERE a.attrelid = 'ao_user_permissions'::regclass
            AND a.attname = 'ao_id'
            AND NOT a.attisdropped
        """))
        
        ao_id_type = result.scalar()
        print(f"\n✅ Type de ao_id : {ao_id_type}")
        
        # Vérifier le type de appel_offres.id
        result = await conn.execute(text("""
            SELECT 
                pg_catalog.format_type(a.atttypid, a.atttypmod) as data_type
            FROM pg_catalog.pg_attribute a
            WHERE a.attrelid = 'appel_offres'::regclass
            AND a.attname = 'id'
            AND NOT a.attisdropped
        """))
        
        ao_table_id_type = result.scalar()
        print(f"✅ Type de appel_offres.id : {ao_table_id_type}")
        
        if ao_id_type == ao_table_id_type:
            print("\n🎉 Les types correspondent parfaitement !")
        else:
            print(f"\n⚠️  Les types ne correspondent pas : {ao_id_type} vs {ao_table_id_type}")


if __name__ == "__main__":
    asyncio.run(check_table())
