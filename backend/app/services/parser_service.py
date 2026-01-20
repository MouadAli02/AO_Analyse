"""Service de parsing et validation du JSON OCR."""
import json
import logging
from pathlib import Path
from typing import Dict, Any, Optional
from datetime import datetime, date
from decimal import Decimal
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.extraction import ExtractionOCRSchema
from app.models import ExtractionOCR, DonneesMetier
from app.services.ao_service import AOService
from app.schemas import AOStatus
from app.core.exceptions import JSONParsingException, JSONValidationException, AONotFoundException

logger = logging.getLogger(__name__)


class ParserService:
    """Service pour parser et valider les JSON générés par le watcher OCR-IA."""
    
    @staticmethod
    async def parse_and_validate_json(
        db: AsyncSession,
        json_path: Path
    ) -> bool:
        """
        Parse et valide un fichier JSON OCR.
        
        Cette fonction est le point d'entrée principal appelé par le Watchdog
        lorsqu'un nouveau fichier JSON est détecté dans output/.
        
        Args:
            db: Session DB
            json_path: Chemin du fichier JSON
        
        Returns:
            True si succès, False sinon
        """
        start_time = datetime.utcnow()
        
        # Extraire ao_id depuis le nom du fichier
        ao_id = ParserService._extract_ao_id_from_filename(json_path.name)
        
        if not ao_id:
            logger.error(f"Cannot extract ao_id from filename: {json_path.name}")
            return False
        
        logger.info(f"📖 Parsing JSON for AO: {ao_id}")
        
        try:
            # Récupérer ou créer l'AO s'il n'existe pas
            try:
                ao = await AOService.get_ao_by_id(db, ao_id)
                logger.debug(f"AO found in database: {ao_id}")
            except AONotFoundException:
                # L'AO n'existe pas, le créer
                logger.info(f"AO not found, creating new entry: {ao_id}")
                ao = await AOService.create_ao_from_json_detection(db, ao_id, json_path)
                logger.info(f"✅ AO created: {ao_id}")
            
            # Lire le fichier JSON
            raw_json = await ParserService._read_json_file(json_path)
            
            # Valider avec Pydantic
            validated_data, validation_errors = await ParserService._validate_json(raw_json)
            
            # Sauvegarder extraction OCR
            extraction = await ParserService._save_extraction_ocr(
                db=db,
                ao_id=ao_id,
                raw_json=raw_json,
                validation_errors=validation_errors
            )
            
            # Extraire et sauvegarder données métier
            if validated_data:
                await ParserService._save_donnees_metier(
                    db=db,
                    ao_id=ao_id,
                    validated_data=validated_data
                )
            
            # Mettre à jour statut AO
            if validation_errors:
                logger.warning(f"Validation completed with errors for AO {ao_id}")
                await AOService.update_status(
                    db=db,
                    ao_id=ao_id,
                    new_status=AOStatus.COMPLETED,  # Complété mais avec warnings
                    error_message=f"Validation warnings: {len(validation_errors)} errors"
                )
            else:
                await AOService.update_status(
                    db=db,
                    ao_id=ao_id,
                    new_status=AOStatus.COMPLETED
                )
            
            # Mettre à jour output_path
            ao.output_path = str(json_path.relative_to(json_path.parent.parent))
            await db.flush()
            
            # Commit transaction
            await db.commit()
            
            # Calculer durée
            duration_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
            
            # Log audit
            await AOService.create_audit_log(
                db=db,
                ao_id=ao_id,
                action="json.parsed",
                details={
                    "json_path": str(json_path),
                    "validation_errors_count": len(validation_errors) if validation_errors else 0
                },
                duration_ms=duration_ms
            )
            
            logger.info(f"✅ JSON parsed successfully for AO {ao_id} in {duration_ms}ms")
            return True
            
        except Exception as e:
            # Cas spécial: duplicate key = AO déjà traité (success silencieux)
            if "duplicate key" in str(e).lower() or "unique" in str(e).lower():
                logger.info(f"ℹ️ AO {ao_id} already processed, skipping")
                try:
                    await db.rollback()
                    # Mettre à jour le statut à COMPLETED si ce n'était pas déjà le cas
                    ao = await AOService.get_ao_by_id(db, ao_id)
                    if ao.status not in [AOStatus.COMPLETED.value, AOStatus.ARCHIVED.value]:
                        await AOService.update_status(
                            db=db,
                            ao_id=ao_id,
                            new_status=AOStatus.COMPLETED
                        )
                        await db.commit()
                except Exception:
                    pass
                return True  # Retourner True car le traitement existe déjà
            
            logger.error(f"❌ Error parsing JSON for AO {ao_id}: {e}", exc_info=True)
            
            try:
                # Rollback transaction
                await db.rollback()
                
                # Mettre à jour statut en échec
                await AOService.update_status(
                    db=db,
                    ao_id=ao_id,
                    new_status=AOStatus.FAILED,
                    error_message=str(e),
                    error_type=type(e).__name__
                )
                
                await db.commit()
            except Exception as rollback_error:
                logger.error(f"Error during rollback: {rollback_error}")
            
            return False
    
    @staticmethod
    def _extract_ao_id_from_filename(filename: str) -> Optional[str]:
        """
        Extrait l'ao_id depuis le nom du fichier.
        
        Format attendu: ao_<ID>.json
        Exemple: ao_12345.json -> 12345
        
        Args:
            filename: Nom du fichier
        
        Returns:
            AO ID ou None si pattern invalide
        """
        if not filename.startswith("ao_") or not filename.endswith(".json"):
            return None
        
        # Extraire la partie entre ao_ et .json
        ao_id = filename[3:-5]  # Enlève "ao_" et ".json"
        
        return ao_id if ao_id else None
    
    @staticmethod
    async def _read_json_file(json_path: Path, max_attempts: int = 3) -> Dict[str, Any]:
        """
        Lit un fichier JSON avec retry.
        
        Args:
            json_path: Chemin du fichier
            max_attempts: Nombre max de tentatives
        
        Returns:
            Dictionnaire JSON
        
        Raises:
            JSONParsingException: Si lecture/parsing échoue
        """
        import asyncio
        
        for attempt in range(1, max_attempts + 1):
            try:
                with json_path.open('r', encoding='utf-8') as f:
                    data = json.load(f)
                    logger.debug(f"JSON loaded successfully: {json_path.name}")
                    return data
            
            except json.JSONDecodeError as e:
                logger.error(
                    f"JSON decode error (attempt {attempt}/{max_attempts}): {e}"
                )
                if attempt < max_attempts:
                    await asyncio.sleep(2 ** attempt)  # Backoff exponentiel
                else:
                    raise JSONParsingException(f"Invalid JSON: {e}")
            
            except Exception as e:
                logger.error(f"Error reading JSON file: {e}")
                raise JSONParsingException(f"Cannot read JSON file: {e}")
    
    @staticmethod
    async def _validate_json(
        raw_json: Dict[str, Any]
    ) -> tuple[Optional[ExtractionOCRSchema], Optional[Dict[str, Any]]]:
        """
        Valide le JSON avec Pydantic.
        
        Args:
            raw_json: Dictionnaire JSON brut
        
        Returns:
            Tuple (données validées, erreurs de validation)
        """
        try:
            validated = ExtractionOCRSchema(**raw_json)
            logger.info("✅ JSON validation successful")
            return validated, None
        
        except ValidationError as e:
            logger.warning(f"⚠️ JSON validation errors: {len(e.errors())} errors")
            logger.debug(f"Validation errors: {e.errors()}")
            
            # Retourner les erreurs mais continuer (données partielles)
            errors_dict = {
                "errors": [
                    {
                        "loc": ".".join(str(x) for x in err["loc"]),
                        "msg": err["msg"],
                        "type": err["type"]
                    }
                    for err in e.errors()
                ]
            }
            
            return None, errors_dict
    
    @staticmethod
    async def _save_extraction_ocr(
        db: AsyncSession,
        ao_id: str,
        raw_json: Dict[str, Any],
        validation_errors: Optional[Dict[str, Any]] = None
    ) -> ExtractionOCR:
        """
        Sauvegarde l'extraction OCR brute.
        
        Args:
            db: Session DB
            ao_id: ID de l'AO
            raw_json: JSON brut
            validation_errors: Erreurs de validation (optionnel)
        
        Returns:
            ExtractionOCR créée
        """
        extraction = ExtractionOCR(
            appel_offre_id=ao_id,
            raw_json=raw_json,
            validation_errors=validation_errors,
            # Optionnel: extraire version OCR et modèle LLM si disponibles
            # ocr_version=raw_json.get("_metadata", {}).get("ocr_version"),
            # llm_model=raw_json.get("_metadata", {}).get("llm_model"),
        )
        
        db.add(extraction)
        await db.flush()
        
        logger.info(f"Extraction OCR saved for AO {ao_id}")
        return extraction
    
    @staticmethod
    async def _save_donnees_metier(
        db: AsyncSession,
        ao_id: str,
        validated_data: ExtractionOCRSchema
    ) -> DonneesMetier:
        """
        Extrait et sauvegarde les données métier depuis le JSON validé.
        
        Args:
            db: Session DB
            ao_id: ID de l'AO
            validated_data: Données validées Pydantic
        
        Returns:
            DonneesMetier créées
        """
        info_gen = validated_data.informations_generales
        cond_fin = validated_data.conditions_financieres
        visite = validated_data.visite_lieux
        delais = validated_data.delais
        criteres = validated_data.criteres_jugement
        
        # Helper pour parser dates
        def parse_date(date_str: Optional[str]) -> Optional[date]:
            if not date_str:
                return None
            try:
                return datetime.strptime(date_str, "%Y-%m-%d").date()
            except:
                return None
        
        donnees = DonneesMetier(
            appel_offre_id=ao_id,
            
            # Informations générales
            client=info_gen.client if info_gen else None,
            numero_ao=info_gen.numero_ao if info_gen else None,
            objet=info_gen.objet if info_gen else None,
            mode_passation=info_gen.mode_passation if info_gen else None,
            type_ao=info_gen.type_ao if info_gen else None,
            type_contrat=info_gen.type_contrat if info_gen else None,
            secteur_activite=info_gen.secteur_activite if info_gen else None,
            duree_execution=info_gen.duree_execution if info_gen else None,
            
            # Dates
            date_publication=parse_date(
                info_gen.dates.get("publication").date if info_gen and info_gen.dates.get("publication") else None
            ),
            heure_publication=info_gen.dates.get("publication").heure if info_gen and info_gen.dates.get("publication") else None,
            date_remise_plis=parse_date(
                info_gen.dates.get("remise_plis").date if info_gen and info_gen.dates.get("remise_plis") else None
            ),
            heure_remise_plis=info_gen.dates.get("remise_plis").heure if info_gen and info_gen.dates.get("remise_plis") else None,
            date_ouverture=parse_date(
                info_gen.dates.get("ouverture_plis").date if info_gen and info_gen.dates.get("ouverture_plis") else None
            ),
            heure_ouverture=info_gen.dates.get("ouverture_plis").heure if info_gen and info_gen.dates.get("ouverture_plis") else None,
            
            # Conditions financières
            cautionnement_provisoire_exige=cond_fin.cautionnement_provisoire.exige if cond_fin and cond_fin.cautionnement_provisoire else None,
            cautionnement_provisoire_montant=cond_fin.cautionnement_provisoire.montant if cond_fin and cond_fin.cautionnement_provisoire else None,
            cautionnement_definitif_exige=cond_fin.cautionnement_definitif.exige if cond_fin and cond_fin.cautionnement_definitif else None,
            cautionnement_definitif_pourcentage=cond_fin.cautionnement_definitif.pourcentage if cond_fin and cond_fin.cautionnement_definitif else None,
            
            # Visite
            visite_obligatoire=visite.obligatoire if visite else None,
            visite_date=parse_date(visite.date) if visite else None,
            visite_lieu=visite.lieu_rdv if visite else None,
            visite_sanction=visite.sanction_non_participation if visite else None,
            
            # Délais
            delai_execution=delais.delai_execution if delais else None,
            delai_validite_offres=delais.delai_validite_offres if delais else None,
            
            # Évaluation
            evaluation_technique_requise=criteres.evaluation_technique.requise if criteres and criteres.evaluation_technique else None,
            evaluation_technique_note_max=criteres.evaluation_technique.note_max if criteres and criteres.evaluation_technique else None,
            evaluation_financiere_requise=criteres.evaluation_financiere.requise if criteres and criteres.evaluation_financiere else None,
            evaluation_financiere_mode=criteres.evaluation_financiere.mode_evaluation if criteres and criteres.evaluation_financiere else None,
            
            # JSONB (données complexes)
            documents_requis=(validated_data.model_dump().get("visite_lieux", {}) or {}).get("documents_requis"),
            enveloppes={
                "enveloppe_1": validated_data.model_dump().get("enveloppe_1"),
                "enveloppe_2": validated_data.model_dump().get("enveloppe_2"),
                "enveloppe_3": validated_data.model_dump().get("enveloppe_3"),
            },
            profils_exiges=(validated_data.model_dump().get("enveloppe_3") or {}).get("equipe_projet", {}).get("profils_exiges") if validated_data.model_dump().get("enveloppe_3") else None,
            criteres_jugement=validated_data.model_dump().get("criteres_jugement"),
            clauses_eliminatoires={"clauses": validated_data.clauses_eliminatoires} if validated_data.clauses_eliminatoires else None,
        )
        
        db.add(donnees)
        await db.flush()
        
        logger.info(f"Données métier saved for AO {ao_id}")
        return donnees
