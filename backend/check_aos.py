import asyncio
from app.database import AsyncSessionLocal
from app.models.ao import AppelOffre
from sqlalchemy import select
from pathlib import Path

async def check():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(AppelOffre))
        aos = result.scalars().all()
        print(f'Nombre d\'AO: {len(aos)}')
        
        for ao in aos[:10]:
            print(f'\nAO {ao.id}:')
            print(f'  Status: {ao.status}')
            print(f'  Input path: {ao.input_path}')
            
            # Vérifier si les fichiers existent
            if ao.input_path:
                input_path = Path(ao.input_path)
                if input_path.exists():
                    files = list(input_path.glob('*'))
                    print(f'  Fichiers trouvés: {len(files)}')
                    for f in files[:3]:
                        print(f'    - {f.name}')
                else:
                    # Chercher dans archive
                    archive_path = Path(str(ao.input_path).replace("/input/", "/archive/").replace("\\input\\", "\\archive\\"))
                    if archive_path.exists():
                        files = list(archive_path.glob('*'))
                        print(f'  Fichiers dans archive: {len(files)}')
                        for f in files[:3]:
                            print(f'    - {f.name}')
                    else:
                        print(f'  Chemin inexistant!')

asyncio.run(check())
