import asyncio
import sys
sys.path.insert(0, '.')
from app.database import AsyncSessionLocal
from app.models.ao import AppelOffre
from sqlalchemy import select
from pathlib import Path

async def test():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(AppelOffre).limit(1))
        ao = result.scalar_one_or_none()
        
        if ao and ao.input_path:
            input_dir = Path(ao.input_path)
            archive_path = Path(str(ao.input_path).replace('/input/', '/archive/').replace('\\input\\', '\\archive\\'))
            
            print(f'AO ID: {ao.id}')
            print(f'Input: {input_dir} - Existe: {input_dir.exists()}')
            print(f'Archive: {archive_path} - Existe: {archive_path.exists()}')
            
            if archive_path.exists():
                files = [f for f in archive_path.iterdir() if f.is_file()]
                print(f'Fichiers dans archive: {[f.name for f in files]}')

asyncio.run(test())
