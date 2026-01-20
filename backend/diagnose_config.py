"""Script pour vérifier et diagnostiquer la configuration des chemins."""
import sys
from pathlib import Path

# Ajouter le répertoire backend au path
backend_dir = Path(__file__).parent
sys.path.insert(0, str(backend_dir))

from app.config import settings

def diagnose_paths():
    """Diagnostique les chemins configurés."""
    print("=" * 80)
    print("DIAGNOSTIC DES CHEMINS")
    print("=" * 80)
    print()
    
    # Répertoire de travail actuel
    current_dir = Path.cwd()
    print(f"📂 Répertoire de travail actuel: {current_dir}")
    print(f"📂 Répertoire du script: {backend_dir}")
    print()
    
    # Vérifier chaque chemin
    paths_to_check = {
        "input_dir": settings.input_dir,
        "output_dir": settings.output_dir,
        "ocr_dir": settings.ocr_dir,
        "archive_dir": settings.archive_dir,
        "temp_dir": settings.temp_dir,
        "upload_dir": settings.upload_dir,
    }
    
    print("📁 CHEMINS CONFIGURÉS:")
    print("-" * 80)
    
    all_ok = True
    for name, path in paths_to_check.items():
        # Résoudre le chemin absolu
        resolved = path.resolve()
        exists = resolved.exists()
        
        status = "✅" if exists else "❌"
        print(f"{status} {name:15} : {path}")
        print(f"   Résolu en     : {resolved}")
        print(f"   Existe        : {exists}")
        
        if exists:
            # Compter les fichiers si c'est output_dir
            if name == "output_dir":
                json_files = list(resolved.glob("ao_*.json"))
                print(f"   Fichiers JSON : {len(json_files)}")
                if json_files:
                    print(f"   Plus récent   : {max(json_files, key=lambda x: x.stat().st_mtime).name}")
        else:
            all_ok = False
            print(f"   ⚠️  ATTENTION : Le répertoire n'existe pas!")
        
        print()
    
    print("=" * 80)
    print("CONFIGURATION WATCHDOG:")
    print("-" * 80)
    print(f"   Watchdog activé          : {settings.watchdog_enabled}")
    print(f"   Délai de stabilité       : {settings.file_stability_delay}s")
    print(f"   Timeout de parsing       : {settings.parsing_timeout}s")
    print(f"   Temps max de traitement  : {settings.max_processing_time}s")
    print(f"   Intervalle de polling    : {settings.polling_interval}s")
    print()
    
    print("=" * 80)
    print("BASE DE DONNÉES:")
    print("-" * 80)
    print(f"   URL: {settings.database_url}")
    print()
    
    # Recommandations
    print("=" * 80)
    print("RECOMMANDATIONS:")
    print("-" * 80)
    
    if not all_ok:
        print("⚠️  Certains répertoires n'existent pas!")
        print("   Solution: Les répertoires devraient être créés automatiquement")
        print("   Vérifiez les permissions d'écriture.")
    
    # Vérifier si on est dans le bon répertoire
    if not (current_dir / "app").exists():
        print("⚠️  Le répertoire courant ne semble pas être 'backend'")
        print(f"   Répertoire actuel: {current_dir}")
        print(f"   Attendu: {backend_dir}")
        print("   Solution: Démarrez le backend depuis le dossier 'backend/'")
        print("   Commande: cd backend && uvicorn app.main:app --reload")
    else:
        print("✅ Vous êtes dans le bon répertoire")
    
    print()
    
    # Chemins absolus recommandés
    print("💡 CHEMINS ABSOLUS RECOMMANDÉS:")
    print("-" * 80)
    project_root = backend_dir.parent
    print(f"   Racine du projet: {project_root}")
    print(f"   data/output     : {project_root / 'data' / 'output'}")
    print()
    
    # Tester l'existence du dossier data
    data_dir = project_root / "data"
    if data_dir.exists():
        print(f"✅ Le dossier data existe: {data_dir}")
        subdirs = ["input", "output", "ocr", "archive", "temp", "upload"]
        for subdir in subdirs:
            subpath = data_dir / subdir
            count = len(list(subpath.glob("*"))) if subpath.exists() else 0
            status = "✅" if subpath.exists() else "❌"
            print(f"   {status} {subdir:10} : {count} fichiers/dossiers")
    else:
        print(f"❌ Le dossier data n'existe pas: {data_dir}")
    
    print()
    print("=" * 80)


if __name__ == "__main__":
    diagnose_paths()
