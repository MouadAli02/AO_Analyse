"""
Extracteur de texte pour différents formats de documents
Supporte : PDF, Word (.doc, .docx), Excel (.xls, .xlsx), CSV
"""
from pathlib import Path
import logging

logger = logging.getLogger(__name__)


class DocumentExtractor:
    """Extrait le texte de différents formats de documents"""
    
    @staticmethod
    def extract_text(file_path: str) -> str:
        """
        Extrait le texte d'un document selon son format
        Supporte: Word (.doc, .docx), Excel (.xls, .xlsx), CSV
        Note: Les PDF sont gérés directement par le worker OCR
        
        Args:
            file_path: Chemin vers le document
            
        Returns:
            Texte extrait du document
        """
        path = Path(file_path)
        extension = path.suffix.lower()
        
        logger.info(f"Extraction de texte depuis {path.name} (format: {extension})")
        
        try:
            if extension in ['.doc', '.docx']:
                return DocumentExtractor._extract_from_word(file_path)
            elif extension in ['.xls', '.xlsx']:
                return DocumentExtractor._extract_from_excel(file_path)
            elif extension == '.csv':
                return DocumentExtractor._extract_from_csv(file_path)
            elif extension == '.pdf':
                logger.warning(f"Les PDF doivent être traités par le worker OCR, pas par l'extracteur")
                return ""
            else:
                logger.warning(f"Format non supporté: {extension}")
                return ""
        except Exception as e:
            logger.error(f"Erreur lors de l'extraction de {path.name}: {e}")
            return ""
    
    @staticmethod
    def _extract_from_word(file_path: str) -> str:
        """Extrait le texte d'un document Word (.doc, .docx)"""
        try:
            from docx import Document
            
            doc = Document(file_path)
            text_parts = []
            
            # Extraire les paragraphes
            for i, paragraph in enumerate(doc.paragraphs, 1):
                if paragraph.text.strip():
                    text_parts.append(paragraph.text)
            
            # Extraire les tableaux
            for i, table in enumerate(doc.tables, 1):
                text_parts.append(f"\n--- TABLEAU {i} ---")
                for row in table.rows:
                    row_text = " | ".join(cell.text.strip() for cell in row.cells)
                    if row_text.strip():
                        text_parts.append(row_text)
            
            full_text = "\n".join(text_parts)
            logger.info(f"Texte extrait de Word: {len(full_text)} caractères")
            return full_text
            
        except ImportError:
            logger.error("python-docx non installé. Installez-le avec: pip install python-docx")
            return ""
        except Exception as e:
            logger.error(f"Erreur lors de l'extraction Word: {e}")
            return ""
    
    @staticmethod
    def _extract_from_excel(file_path: str) -> str:
        """Extrait le texte d'un fichier Excel (.xls, .xlsx)"""
        try:
            import pandas as pd
            
            # Lire toutes les feuilles
            excel_file = pd.ExcelFile(file_path)
            text_parts = []
            
            for sheet_name in excel_file.sheet_names:
                df = pd.read_excel(excel_file, sheet_name=sheet_name)
                
                text_parts.append(f"\n--- FEUILLE: {sheet_name} ---")
                
                # Convertir le DataFrame en texte
                # Remplacer NaN par des chaînes vides
                df_filled = df.fillna('')
                
                # Extraire les en-têtes
                headers = " | ".join(str(col) for col in df_filled.columns)
                text_parts.append(headers)
                text_parts.append("-" * len(headers))
                
                # Extraire les lignes
                for _, row in df_filled.iterrows():
                    row_text = " | ".join(str(val) for val in row.values)
                    if row_text.strip():
                        text_parts.append(row_text)
            
            full_text = "\n".join(text_parts)
            logger.info(f"Texte extrait d'Excel: {len(full_text)} caractères, {len(excel_file.sheet_names)} feuilles")
            return full_text
            
        except ImportError:
            logger.error("pandas et/ou openpyxl non installés. Installez avec: pip install pandas openpyxl")
            return ""
        except Exception as e:
            logger.error(f"Erreur lors de l'extraction Excel: {e}")
            return ""
    
    @staticmethod
    def _extract_from_csv(file_path: str) -> str:
        """Extrait le texte d'un fichier CSV"""
        try:
            import pandas as pd
            
            # Essayer différents encodages
            encodings = ['utf-8', 'latin1', 'iso-8859-1', 'cp1252']
            df = None
            
            for encoding in encodings:
                try:
                    df = pd.read_csv(file_path, encoding=encoding)
                    break
                except UnicodeDecodeError:
                    continue
            
            if df is None:
                logger.error(f"Impossible de lire le CSV avec les encodages testés")
                return ""
            
            text_parts = ["\n--- FICHIER CSV ---"]
            
            # Remplacer NaN par des chaînes vides
            df_filled = df.fillna('')
            
            # Extraire les en-têtes
            headers = " | ".join(str(col) for col in df_filled.columns)
            text_parts.append(headers)
            text_parts.append("-" * len(headers))
            
            # Extraire les lignes
            for _, row in df_filled.iterrows():
                row_text = " | ".join(str(val) for val in row.values)
                if row_text.strip():
                    text_parts.append(row_text)
            
            full_text = "\n".join(text_parts)
            logger.info(f"Texte extrait du CSV: {len(full_text)} caractères, {len(df)} lignes")
            return full_text
            
        except ImportError:
            logger.error("pandas non installé. Installez avec: pip install pandas")
            return ""
        except Exception as e:
            logger.error(f"Erreur lors de l'extraction CSV: {e}")
            return ""
