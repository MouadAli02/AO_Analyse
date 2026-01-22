"""Package schemas - importe tous les schémas Pydantic."""
from app.schemas.ao import (
    AOStatus,
    AppelOffreCreate,
    AppelOffreUpdate,
    AppelOffreResponse,
    AppelOffreListResponse,
    AppelOffreStatusResponse,
)
from app.schemas.document import (
    DocumentCreate,
    DocumentResponse,
    DocumentUploadResponse,
)
from app.schemas.extraction import (
    ExtractionOCRSchema,
    ExtractionOCRResponse,
    ExtractionOCRCreate,
)
from app.schemas.metier import (
    DonneesMetierResponse,
    DonneesMetierCreate,
)
from app.schemas.permissions import (
    AOPermissionCreate,
    AOPermissionUpdate,
    AOPermissionResponse,
    AOPermissionBulkCreate,
    AOPermissionPreset,
    AOPermissionPresetCreate,
    AOUserSummary,
    AOPermissionList,
    EnvelopeType,
)

__all__ = [
    "AOStatus",
    "AppelOffreCreate",
    "AppelOffreUpdate",
    "AppelOffreResponse",
    "AppelOffreListResponse",
    "AppelOffreStatusResponse",
    "DocumentCreate",
    "DocumentResponse",
    "DocumentUploadResponse",
    "ExtractionOCRSchema",
    "ExtractionOCRResponse",
    "ExtractionOCRCreate",
    "DonneesMetierResponse",
    "DonneesMetierCreate",
    "AOPermissionCreate",
    "AOPermissionUpdate",
    "AOPermissionResponse",
    "AOPermissionBulkCreate",
    "AOPermissionPreset",
    "AOPermissionPresetCreate",
    "AOUserSummary",
    "AOPermissionList",
    "EnvelopeType",
]
