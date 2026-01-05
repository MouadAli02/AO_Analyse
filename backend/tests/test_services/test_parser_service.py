"""Tests du service Parser."""
import pytest
from pathlib import Path
from app.services.parser_service import ParserService


def test_extract_ao_id_from_filename():
    """Test de l'extraction de l'ao_id depuis le nom de fichier."""
    # Valide
    assert ParserService._extract_ao_id_from_filename("ao_12345.json") == "12345"
    assert ParserService._extract_ao_id_from_filename("ao_uuid-test-123.json") == "uuid-test-123"
    
    # Invalide
    assert ParserService._extract_ao_id_from_filename("test.json") is None
    assert ParserService._extract_ao_id_from_filename("ao_.json") is None
    assert ParserService._extract_ao_id_from_filename("ao_12345.txt") is None


@pytest.mark.asyncio
async def test_validate_json_valid(sample_json_ocr):
    """Test de validation d'un JSON valide."""
    validated, errors = await ParserService._validate_json(sample_json_ocr)
    
    assert validated is not None
    assert errors is None
    assert validated.informations_generales.client == "Ministère Test"


@pytest.mark.asyncio
async def test_validate_json_invalid():
    """Test de validation d'un JSON invalide."""
    invalid_json = {
        "informations_generales": {
            "client": 12345,  # Doit être string
        }
    }
    
    validated, errors = await ParserService._validate_json(invalid_json)
    
    assert validated is None
    assert errors is not None
    assert "errors" in errors
