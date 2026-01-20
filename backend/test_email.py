"""
Script de test pour l'envoi d'emails.
Permet de vérifier que la configuration SMTP fonctionne correctement.
"""
import sys
import os
from pathlib import Path

# Ajouter le dossier backend au path
backend_dir = Path(__file__).parent
sys.path.insert(0, str(backend_dir))

from app.services.email_service import email_service
from app.config import settings


def test_email():
    """Test l'envoi d'un email d'approbation."""
    
    print("=" * 60)
    print("🧪 Test d'envoi d'email - AOO Gouvernance")
    print("=" * 60)
    print()
    
    # Vérifier la configuration
    print("📋 Configuration SMTP actuelle :")
    print(f"   SMTP Activé    : {settings.smtp_enabled}")
    print(f"   Serveur        : {settings.smtp_host}")
    print(f"   Port           : {settings.smtp_port}")
    print(f"   Username       : {settings.smtp_username}")
    print(f"   Password       : {'***' if settings.smtp_password else 'Non défini'}")
    print(f"   TLS            : {settings.smtp_use_tls}")
    print(f"   Email From     : {settings.smtp_from_email or settings.smtp_username}")
    print()
    
    if not settings.smtp_enabled:
        print("⚠️  SMTP est désactivé dans la configuration (.env)")
        print("   Changez SMTP_ENABLED=true dans le fichier .env")
        return
    
    if not settings.smtp_host or not settings.smtp_username or not settings.smtp_password:
        print("⚠️  Configuration SMTP incomplète")
        print("   Vérifiez que SMTP_HOST, SMTP_USERNAME et SMTP_PASSWORD sont définis dans .env")
        return
    
    # Demander l'email de test
    print("📧 Entrez l'adresse email pour recevoir le test :")
    test_email_address = input("   Email : ").strip()
    
    if not test_email_address or "@" not in test_email_address:
        print("❌ Adresse email invalide")
        return
    
    print()
    print(f"📤 Envoi de l'email de test à {test_email_address}...")
    print()
    
    # Envoyer l'email de test
    try:
        success = email_service.send_approval_email(
            to_email=test_email_address,
            user_name="Utilisateur Test"
        )
        
        if success:
            print("✅ Email envoyé avec succès !")
            print(f"   Vérifiez votre boîte de réception : {test_email_address}")
            print("   (N'oubliez pas de vérifier les spams)")
        else:
            print("❌ Échec de l'envoi de l'email")
            print("   Vérifiez les logs pour plus de détails")
            print("   Logs : backend/logs/app.log")
            
    except Exception as e:
        print(f"❌ Erreur lors de l'envoi : {e}")
        print("   Vérifiez votre configuration SMTP dans .env")
    
    print()
    print("=" * 60)


if __name__ == "__main__":
    test_email()
