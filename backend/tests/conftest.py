"""Fichier de configuration pytest."""
import asyncio
import pytest
import pytest_asyncio
from pathlib import Path
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from httpx import AsyncClient

from app.main import app
from app.database import Base, get_db
from app.config import settings


# Database de test
TEST_DATABASE_URL = "postgresql+asyncpg://postgres:postgres@localhost:5432/ao_system_test"

# Engine de test
test_engine = create_async_engine(
    TEST_DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
)

# Session factory de test
TestAsyncSessionLocal = async_sessionmaker(
    test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


@pytest.fixture(scope="session")
def event_loop():
    """Crée une event loop pour la session de tests."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="function")
async def db_session():
    """
    Fixture de session DB pour tests.
    
    Crée les tables, yield la session, puis rollback.
    """
    # Créer les tables
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    # Créer session
    async with TestAsyncSessionLocal() as session:
        yield session
        await session.rollback()
    
    # Nettoyer
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def client(db_session):
    """
    Fixture de client HTTP async pour tester l'API.
    
    Override la dépendance get_db pour utiliser la DB de test.
    """
    async def override_get_db():
        yield db_session
    
    app.dependency_overrides[get_db] = override_get_db
    
    async with AsyncClient(app=app, base_url="http://test") as ac:
        yield ac
    
    app.dependency_overrides.clear()


@pytest.fixture
def sample_pdf_path(tmp_path):
    """Crée un fichier PDF de test."""
    pdf_file = tmp_path / "test.pdf"
    pdf_file.write_bytes(b"%PDF-1.4\n%Test PDF content\n")
    return pdf_file


@pytest.fixture
def sample_json_ocr():
    """Retourne un JSON OCR valide exemple."""
    return {
        "informations_generales": {
            "client": "Ministère Test",
            "numero_ao": "AO-2026-001",
            "objet": "Test Appel d'Offres",
            "mode_passation": "Appel d'offres ouvert",
            "type_ao": "AO sur offres de prix",
            "type_contrat": "Marché de fournitures",
            "secteur_activite": "Informatique",
            "duree_execution": "6 mois",
            "dates": {
                "publication": {
                    "date": "2026-01-15",
                    "heure": "10:00:00"
                },
                "remise_plis": {
                    "date": "2026-02-15",
                    "heure": "14:00:00"
                },
                "ouverture_plis": {
                    "date": "2026-02-15",
                    "heure": "15:00:00"
                }
            }
        },
        "conditions_financieres": {
            "cautionnement_provisoire": {
                "exige": True,
                "montant": 50000.0
            },
            "cautionnement_definitif": {
                "exige": True,
                "pourcentage": 3.0
            }
        },
        "visite_lieux": {
            "obligatoire": False,
            "date": None,
            "lieu_rdv": None,
            "sanction_non_participation": None,
            "documents_requis": []
        },
        "enveloppe_1": {
            "dossier_administratif": {
                "documents_requis": [
                    {
                        "document": "Déclaration sur l'honneur",
                        "exigence_descriptive": "Signée et datée",
                        "eliminatoire": True,
                        "reference": "RC Article 5"
                    }
                ]
            },
            "dossier_technique_qualification_env1": {
                "documents_requis": []
            }
        },
        "enveloppe_2": {
            "offre_financiere": {
                "documents_requis": [
                    {
                        "document": "Bordereau des prix",
                        "exigence_descriptive": "Signé et cacheté",
                        "eliminatoire": True,
                        "reference": "CPS Article 10"
                    }
                ]
            }
        },
        "enveloppe_3": {
            "offre_technique": {
                "documents_requis": []
            },
            "equipe_projet": {
                "profils_exiges": [],
                "documents_equipe": []
            }
        },
        "documentation_technique_depot_physique": {
            "requis": False,
            "documents_concernes": [],
            "lieu_depot": None,
            "date_limite_depot": None
        },
        "delais": {
            "delai_execution": "6 mois",
            "delai_validite_offres": "90 jours"
        },
        "criteres_jugement": {
            "evaluation_technique": {
                "requise": True,
                "note_max": 60.0,
                "criteres": [
                    {
                        "intitule": "Méthodologie",
                        "note_max": 30.0
                    },
                    {
                        "intitule": "Équipe projet",
                        "note_max": 30.0
                    }
                ]
            },
            "evaluation_financiere": {
                "requise": True,
                "mode_evaluation": "Prix le plus bas"
            }
        },
        "clauses_eliminatoires": [
            "Non respect du délai de soumission",
            "Dossier incomplet"
        ]
    }
