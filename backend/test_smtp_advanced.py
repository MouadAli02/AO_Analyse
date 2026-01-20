"""
Script de diagnostic SMTP avancé.
Teste la connexion et donne plus de détails sur les erreurs.
"""
import sys
import os
import smtplib
from pathlib import Path
from email.mime.text import MIMEText

# Ajouter le dossier backend au path
backend_dir = Path(__file__).parent
sys.path.insert(0, str(backend_dir))

from app.config import settings


def test_smtp_connection():
    """Test de connexion SMTP détaillé."""
    
    print("=" * 70)
    print("🔍 Diagnostic SMTP Détaillé")
    print("=" * 70)
    print()
    
    print("📋 Configuration :")
    print(f"   Host       : {settings.smtp_host}")
    print(f"   Port       : {settings.smtp_port}")
    print(f"   Username   : {settings.smtp_username}")
    print(f"   Password   : {'*' * 20} (longueur: {len(settings.smtp_password or '')})")
    print(f"   TLS        : {settings.smtp_use_tls}")
    print(f"   From Email : {settings.smtp_from_email}")
    print()
    
    if not settings.smtp_host or not settings.smtp_username or not settings.smtp_password:
        print("❌ Configuration incomplète")
        return
    
    # Test 1 : Connexion de base
    print("🔌 Test 1 : Connexion au serveur SMTP...")
    try:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10)
        print(f"✅ Connexion établie à {settings.smtp_host}:{settings.smtp_port}")
        
        # Test 2 : EHLO
        print("\n🤝 Test 2 : Handshake EHLO...")
        code, message = server.ehlo()
        print(f"✅ EHLO réussi (code {code})")
        
        # Test 3 : STARTTLS
        if settings.smtp_use_tls:
            print("\n🔐 Test 3 : Activation TLS...")
            try:
                server.starttls()
                print("✅ TLS activé")
                
                # Refaire EHLO après STARTTLS
                code, message = server.ehlo()
                print(f"✅ EHLO après TLS réussi (code {code})")
            except Exception as e:
                print(f"❌ Erreur TLS : {e}")
                server.quit()
                return
        
        # Test 4 : Authentification
        print("\n🔑 Test 4 : Authentification...")
        try:
            server.login(settings.smtp_username, settings.smtp_password)
            print("✅ Authentification réussie")
            
            # Test 5 : Envoi d'un email de test
            print("\n📧 Test 5 : Envoi d'un email de test...")
            test_email = input("   Entrez votre email pour le test : ").strip()
            
            if test_email and "@" in test_email:
                msg = MIMEText("Ceci est un email de test du système AOO Gouvernance.")
                msg['Subject'] = "🧪 Test SMTP - AOO Gouvernance"
                msg['From'] = settings.smtp_from_email or settings.smtp_username
                msg['To'] = test_email
                
                try:
                    server.sendmail(
                        settings.smtp_from_email or settings.smtp_username,
                        test_email,
                        msg.as_string()
                    )
                    print(f"✅ Email de test envoyé à {test_email}")
                    print("   Vérifiez votre boîte de réception (et les spams)")
                except Exception as e:
                    print(f"❌ Erreur lors de l'envoi : {e}")
            
        except smtplib.SMTPAuthenticationError as e:
            print(f"❌ Erreur d'authentification : {e}")
            print("\n💡 Vérifications à faire :")
            print("   1. La clé API SendGrid est-elle valide ?")
            print("   2. SMTP_USERNAME doit être exactement 'apikey' (pas votre email)")
            print("   3. SMTP_PASSWORD doit être votre clé API SendGrid (commence par SG.)")
            print("   4. La clé API a-t-elle les permissions 'Mail Send' ?")
        except Exception as e:
            print(f"❌ Erreur : {e}")
        
        server.quit()
        print("\n✅ Déconnexion SMTP")
        
    except ConnectionRefusedError:
        print(f"❌ Connexion refusée - Le serveur {settings.smtp_host}:{settings.smtp_port} n'est pas accessible")
        print("   Vérifiez votre pare-feu ou proxy")
    except smtplib.SMTPConnectError as e:
        print(f"❌ Erreur de connexion : {e}")
    except TimeoutError:
        print(f"❌ Timeout - Impossible de se connecter à {settings.smtp_host}:{settings.smtp_port}")
        print("   Vérifiez votre connexion internet et votre pare-feu")
    except Exception as e:
        print(f"❌ Erreur inattendue : {type(e).__name__}: {e}")
        import traceback
        print("\n📋 Stack trace complet :")
        traceback.print_exc()
    
    print()
    print("=" * 70)
    print("\n💡 Si le problème persiste :")
    print("   1. Vérifiez que l'email expéditeur est vérifié dans SendGrid")
    print("   2. Recréez une nouvelle clé API avec 'Full Access'")
    print("   3. Essayez Mailtrap pour tester (voir MAILTRAP_CONFIG.txt)")
    print("   4. Consultez les logs SendGrid : https://app.sendgrid.com/email_activity")
    print()


if __name__ == "__main__":
    test_smtp_connection()
