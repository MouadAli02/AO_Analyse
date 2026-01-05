"""
Script exemple d'utilisation du backend AO.

Ce script démontre:
1. Upload d'un AO avec documents
2. Vérification du statut
3. Attente de la complétion
4. Récupération des données
"""
import requests
import time
import json
from pathlib import Path
from typing import Optional

# Configuration
BASE_URL = "http://localhost:8000"
API_V1 = f"{BASE_URL}/api/v1"


class AOClient:
    """Client Python pour l'API AO."""
    
    def __init__(self, base_url: str = BASE_URL):
        self.base_url = base_url
        self.api_v1 = f"{base_url}/api/v1"
    
    def health_check(self) -> dict:
        """Vérifie la santé du système."""
        response = requests.get(f"{self.base_url}/health")
        response.raise_for_status()
        return response.json()
    
    def create_ao(self, files: list[str], uploaded_by: Optional[str] = None) -> dict:
        """
        Crée un nouvel AO avec upload de documents.
        
        Args:
            files: Liste de chemins vers les fichiers PDF
            uploaded_by: Nom de l'utilisateur
        
        Returns:
            Détails de l'AO créé
        """
        files_data = []
        
        for file_path in files:
            path = Path(file_path)
            if not path.exists():
                raise FileNotFoundError(f"File not found: {file_path}")
            
            files_data.append(
                ('files', (path.name, open(path, 'rb'), 'application/pdf'))
            )
        
        data = {}
        if uploaded_by:
            data['uploaded_by'] = uploaded_by
        
        response = requests.post(
            f"{self.api_v1}/ao",
            files=files_data,
            data=data
        )
        
        # Fermer les fichiers
        for _, (_, file_obj, _) in files_data:
            file_obj.close()
        
        response.raise_for_status()
        return response.json()
    
    def get_ao(self, ao_id: str) -> dict:
        """Récupère un AO par son ID."""
        response = requests.get(f"{self.api_v1}/ao/{ao_id}")
        response.raise_for_status()
        return response.json()
    
    def get_ao_status(self, ao_id: str) -> dict:
        """Récupère le statut d'un AO."""
        response = requests.get(f"{self.api_v1}/ao/{ao_id}/status")
        response.raise_for_status()
        return response.json()
    
    def get_extraction(self, ao_id: str) -> dict:
        """Récupère l'extraction OCR."""
        response = requests.get(f"{self.api_v1}/ao/{ao_id}/extraction")
        response.raise_for_status()
        return response.json()
    
    def get_metier(self, ao_id: str) -> dict:
        """Récupère les données métier."""
        response = requests.get(f"{self.api_v1}/ao/{ao_id}/metier")
        response.raise_for_status()
        return response.json()
    
    def list_aos(
        self,
        status: Optional[str] = None,
        page: int = 1,
        page_size: int = 50
    ) -> dict:
        """Liste les AOs avec filtres."""
        params = {'page': page, 'page_size': page_size}
        if status:
            params['status'] = status
        
        response = requests.get(f"{self.api_v1}/ao", params=params)
        response.raise_for_status()
        return response.json()
    
    def wait_for_completion(
        self,
        ao_id: str,
        timeout: int = 600,
        interval: int = 5
    ) -> dict:
        """
        Attend la complétion du traitement.
        
        Args:
            ao_id: ID de l'AO
            timeout: Timeout max en secondes
            interval: Intervalle de vérification en secondes
        
        Returns:
            Statut final
        """
        start_time = time.time()
        
        while True:
            elapsed = time.time() - start_time
            
            if elapsed > timeout:
                raise TimeoutError(f"AO {ao_id} not completed after {timeout}s")
            
            status = self.get_ao_status(ao_id)
            
            print(f"⏳ Status: {status['status']} (elapsed: {int(elapsed)}s)")
            
            if status['status'] in ['completed', 'failed', 'timeout']:
                return status
            
            time.sleep(interval)


def main():
    """Fonction principale - exemple d'utilisation."""
    
    client = AOClient()
    
    # 1. Health check
    print("🏥 Health check...")
    health = client.health_check()
    print(f"✅ System status: {health['status']}")
    print()
    
    # 2. Upload d'un AO
    print("📤 Uploading AO...")
    files = [
        "path/to/RC.pdf",
        "path/to/CPS.pdf",
        "path/to/Avis.pdf",
    ]
    
    try:
        ao = client.create_ao(files, uploaded_by="John Doe")
        ao_id = ao['id']
        
        print(f"✅ AO created:")
        print(f"   ID: {ao_id}")
        print(f"   Status: {ao['status']}")
        print(f"   Documents: {ao['total_documents']}")
        print(f"   Size: {ao['total_size_bytes']} bytes")
        print()
        
    except FileNotFoundError as e:
        print(f"❌ Error: {e}")
        print("ℹ️  Please update the file paths in the script")
        return
    
    # 3. Attendre la complétion
    print("⏳ Waiting for OCR processing...")
    print("   (This may take 30 seconds to 5 minutes)")
    print()
    
    try:
        final_status = client.wait_for_completion(ao_id, timeout=600, interval=10)
        
        if final_status['status'] == 'completed':
            print(f"✅ Processing completed!")
            print(f"   Duration: {final_status.get('processing_duration_ms', 0)}ms")
            print()
        else:
            print(f"⚠️  Processing ended with status: {final_status['status']}")
            if final_status.get('error_message'):
                print(f"   Error: {final_status['error_message']}")
            return
        
    except TimeoutError as e:
        print(f"❌ {e}")
        return
    
    # 4. Récupérer les données
    print("📊 Retrieving data...")
    
    # Extraction OCR
    try:
        extraction = client.get_extraction(ao_id)
        print(f"✅ Extraction OCR:")
        print(f"   Extracted at: {extraction['extracted_at']}")
        if extraction.get('validation_errors'):
            print(f"   ⚠️  Validation errors: {len(extraction['validation_errors'])} errors")
        else:
            print(f"   ✅ Validation: OK")
        print()
    except requests.HTTPError as e:
        print(f"❌ No extraction available: {e}")
    
    # Données métier
    try:
        metier = client.get_metier(ao_id)
        print(f"✅ Données métier:")
        print(f"   Client: {metier.get('client', 'N/A')}")
        print(f"   Numéro AO: {metier.get('numero_ao', 'N/A')}")
        print(f"   Objet: {metier.get('objet', 'N/A')[:100]}...")
        print(f"   Date remise plis: {metier.get('date_remise_plis', 'N/A')}")
        print(f"   Cautionnement provisoire: {metier.get('cautionnement_provisoire_montant', 'N/A')}")
        print()
        
        # Sauvegarder dans un fichier
        output_file = f"ao_{ao_id}_metier.json"
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(metier, f, ensure_ascii=False, indent=2, default=str)
        
        print(f"💾 Données sauvegardées dans: {output_file}")
        
    except requests.HTTPError as e:
        print(f"❌ No business data available: {e}")
    
    # 5. Lister tous les AOs
    print()
    print("📋 Listing all completed AOs...")
    aos = client.list_aos(status='completed', page_size=5)
    print(f"   Total: {aos['total']} AOs")
    print(f"   Page: {aos['page']}/{aos['pages']}")
    
    for ao in aos['items'][:3]:
        print(f"   - {ao['id']}: {ao['status']} ({ao.get('ao_number', 'N/A')})")


if __name__ == "__main__":
    main()
