import asyncio
from pathlib import Path
import sys
sys.path.insert(0, '.')

from app.api.v1.appels_offres import get_original_documents
from app.database import AsyncSessionLocal
from app.models.ao import AppelOffre
from sqlalchemy import select

async def test_endpoint():
    async with AsyncSessionLocal() as db:
        # Récupérer un AO
        result = await db.execute(select(AppelOffre).limit(1))
        ao = result.scalar_one_or_none()
        
        if not ao:
            print("Aucun AO trouvé")
            return
        
        print(f"Test avec AO: {ao.id}")
        print(f"Input path: {ao.input_path}")
        
        # Simuler l'appel de l'endpoint
        from types import SimpleNamespace
        
        # Créer un mock user
        mock_user = SimpleNamespace(id="test", email="test@test.com")
        
        # Appeler la fonction
        result = await get_original_documents(
            ao_id=ao.id,
            db=db,
            current_user=mock_user
        )
        
        print(f"\nRésultat:")
        print(f"Error: {result.get('error')}")
        print(f"Data: {result.get('data')}")
        
        if result.get('data'):
            print(f"\nNombre de documents: {len(result['data'])}")
            for doc in result['data']:
                print(f"  - {doc['name']} ({doc['size']} bytes)")

asyncio.run(test_endpoint())
