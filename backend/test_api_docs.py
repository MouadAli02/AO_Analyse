import requests

# Tester l'endpoint des documents originaux
ao_id = "34da19ed-a1ee-4c78-a733-1023e94d86ab"
url = f"http://localhost:8000/api/v1/appels-offres/{ao_id}/original-documents"

try:
    response = requests.get(url)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Erreur: {e}")
