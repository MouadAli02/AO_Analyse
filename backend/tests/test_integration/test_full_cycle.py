"""Tests d'intégration du cycle complet."""
import pytest
import json
from pathlib import Path
from httpx import AsyncClient
from app.services.parser_service import ParserService


@pytest.mark.asyncio
async def test_full_cycle(
    client: AsyncClient,
    db_session,
    sample_pdf_path,
    sample_json_ocr,
    tmp_path
):
    """
    Test du cycle complet:
    1. Upload AO
    2. Simulation watcher (création JSON)
    3. Parsing automatique
    4. Récupération données
    """
    # 1. Upload AO
    with open(sample_pdf_path, "rb") as f:
        files = [("files", ("test.pdf", f, "application/pdf"))]
        response = await client.post("/api/v1/ao", files=files)
    
    assert response.status_code == 201
    ao_id = response.json()["id"]
    
    # 2. Simuler watcher: créer JSON output
    output_file = tmp_path / f"ao_{ao_id}.json"
    with output_file.open('w', encoding='utf-8') as f:
        json.dump(sample_json_ocr, f, ensure_ascii=False, indent=2)
    
    # 3. Parser le JSON (simulation détection Watchdog)
    success = await ParserService.parse_and_validate_json(
        db=db_session,
        json_path=output_file
    )
    
    assert success is True
    
    # 4. Vérifier statut
    response = await client.get(f"/api/v1/ao/{ao_id}/status")
    assert response.status_code == 200
    assert response.json()["status"] == "completed"
    
    # 5. Récupérer extraction
    response = await client.get(f"/api/v1/ao/{ao_id}/extraction")
    assert response.status_code == 200
    extraction = response.json()
    assert "raw_json" in extraction
    
    # 6. Récupérer données métier
    response = await client.get(f"/api/v1/ao/{ao_id}/metier")
    assert response.status_code == 200
    metier = response.json()
    assert metier["client"] == "Ministère Test"
    assert metier["numero_ao"] == "AO-2026-001"
