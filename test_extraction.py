"""
Script de test pour l'extraction de texte multi-formats
"""
from pathlib import Path
from src.services.ocr.document_extractor import DocumentExtractor

# Fichiers de test (à adapter selon vos fichiers)
test_files = [
    "test.pdf",
    "test.docx", 
    "test.xlsx",
    "test.csv"
]

def test_extraction():
    print("=== Test d'extraction multi-formats ===\n")
    
    for file_name in test_files:
        file_path = Path(file_name)
        
        if not file_path.exists():
            print(f"⚠️  Fichier non trouvé: {file_name}")
            continue
        
        print(f"\n📄 Test extraction: {file_name}")
        print("-" * 50)
        
        text = DocumentExtractor.extract_text(str(file_path))
        
        if text:
            print(f"✅ Extraction réussie!")
            print(f"   Longueur: {len(text)} caractères")
            print(f"   Aperçu: {text[:200]}...")
        else:
            print(f"❌ Échec de l'extraction")

if __name__ == "__main__":
    test_extraction()
