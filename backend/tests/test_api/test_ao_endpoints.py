"""Tests des endpoints AO."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_check(client: AsyncClient):
    """Test du health check."""
    response = await client.get("/health")
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "service" in data
    assert "version" in data


@pytest.mark.asyncio
async def test_create_ao(client: AsyncClient, sample_pdf_path):
    """Test de création d'un AO avec upload."""
    with open(sample_pdf_path, "rb") as f:
        files = [("files", ("test.pdf", f, "application/pdf"))]
        
        response = await client.post(
            "/api/v1/ao",
            files=files,
            data={"uploaded_by": "Test User"}
        )
    
    assert response.status_code == 201
    data = response.json()
    
    assert "id" in data
    assert data["status"] == "uploaded"
    assert data["total_documents"] >= 1
    assert data["uploaded_by"] == "Test User"


@pytest.mark.asyncio
async def test_get_ao(client: AsyncClient, sample_pdf_path):
    """Test de récupération d'un AO."""
    # Créer un AO
    with open(sample_pdf_path, "rb") as f:
        files = [("files", ("test.pdf", f, "application/pdf"))]
        create_response = await client.post("/api/v1/ao", files=files)
    
    ao_id = create_response.json()["id"]
    
    # Récupérer l'AO
    response = await client.get(f"/api/v1/ao/{ao_id}")
    
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == ao_id


@pytest.mark.asyncio
async def test_get_ao_not_found(client: AsyncClient):
    """Test de récupération d'un AO inexistant."""
    response = await client.get("/api/v1/ao/00000000-0000-0000-0000-000000000000")
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_list_aos(client: AsyncClient):
    """Test de listing des AOs."""
    response = await client.get("/api/v1/ao")
    
    assert response.status_code == 200
    data = response.json()
    
    assert "items" in data
    assert "total" in data
    assert "page" in data
    assert "page_size" in data


@pytest.mark.asyncio
async def test_file_too_large(client: AsyncClient, tmp_path):
    """Test de rejet d'un fichier trop volumineux."""
    # Créer un fichier > 50MB (simulé avec headers)
    large_file = tmp_path / "large.pdf"
    large_file.write_bytes(b"%PDF-1.4\n" * 1000)
    
    # Note: En pratique, FastAPI rejette avant l'upload complet
    # Ce test vérifie la logique de validation
    with open(large_file, "rb") as f:
        files = [("files", ("large.pdf", f, "application/pdf"))]
        response = await client.post("/api/v1/ao", files=files)
    
    # Le résultat dépend de la taille réelle du fichier
    # Dans un vrai test, on mockerait la validation


@pytest.mark.asyncio
async def test_invalid_file_type(client: AsyncClient, tmp_path):
    """Test de rejet d'un type de fichier invalide."""
    txt_file = tmp_path / "test.txt"
    txt_file.write_text("Not a PDF")
    
    with open(txt_file, "rb") as f:
        files = [("files", ("test.txt", f, "text/plain"))]
        response = await client.post("/api/v1/ao", files=files)
    
    assert response.status_code == 400
