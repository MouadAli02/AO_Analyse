"""
Service d'envoi d'emails pour les notifications utilisateurs.
"""
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.image import MIMEImage
from typing import Optional
from pathlib import Path
from app.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    """Service pour envoyer des emails de notification."""
    
    @staticmethod
    def _get_smtp_connection():
        """Crée une connexion SMTP."""
        if not settings.smtp_host or not settings.smtp_port:
            logger.warning("Configuration SMTP non définie")
            return None
            
        try:
            if settings.smtp_use_tls:
                server = smtplib.SMTP(settings.smtp_host, settings.smtp_port)
                server.starttls()
            else:
                server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port)
            
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            
            return server
        except Exception as e:
            logger.error(f"Erreur de connexion SMTP: {e}")
            return None
    
    @staticmethod
    def send_approval_email(to_email: str, user_name: str) -> bool:
        """
        Envoie un email de notification d'approbation.
        
        Args:
            to_email: Adresse email du destinataire
            user_name: Nom de l'utilisateur
            
        Returns:
            True si l'email a été envoyé, False sinon
        """
        if not settings.smtp_enabled:
            logger.info(f"SMTP désactivé - Email d'approbation non envoyé à {to_email}")
            return False
            
        try:
            msg = MIMEMultipart('alternative')
            msg['Subject'] = "Votre accès à AOO Gouvernance a été approuvé"
            
            # Format expéditeur avec nom si disponible
            from_email = settings.smtp_from_email or settings.smtp_username
            if settings.smtp_from_name:
                msg['From'] = f"{settings.smtp_from_name} <{from_email}>"
            else:
                msg['From'] = from_email
            
            msg['To'] = to_email
            
            # Version texte
            text_content = f"""
Bonjour {user_name},

Bonne nouvelle ! Votre demande d'accès à l'application AOO Gouvernance a été approuvée par un administrateur.

Vous pouvez maintenant vous connecter à l'application en utilisant votre compte Google :
{settings.frontend_url}

Cordialement,
L'équipe AOO Gouvernance
            """
            
            # Version HTML
            html_content = f"""
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Accès Approuvé - AOO Gouvernance</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header avec logo -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #f8485e 0%, #e03450 100%); padding: 50px 40px; text-align: center;">
                            <!-- Logo -->
                            <div style="margin: 0 auto 30px auto; width: 140px; height: 140px; background-color: #ffffff; border-radius: 20px; display: inline-block; padding: 15px; box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);">
                                <img src="cid:logo_aoo" alt="AOO Gouvernance" width="110" height="110" style="display: block; margin: 0 auto; object-fit: contain;" />
                            </div>
                            <h1 style="margin: 0; color: #ffffff; font-size: 32px; font-weight: 700; letter-spacing: -0.5px;">Accès Approuvé</h1>
                            <p style="margin: 12px 0 0 0; color: #ffffff; font-size: 16px; opacity: 0.9;">AOO Gouvernance</p>
                        </td>
                    </tr>
                    
                    <!-- Contenu -->
                    <tr>
                        <td style="padding: 48px 40px;">
                            <p style="margin: 0 0 24px 0; color: #374151; font-size: 16px; line-height: 1.6;">
                                Bonjour <strong style="color: #1f2937;">{user_name}</strong>,
                            </p>
                            
                            <p style="margin: 0 0 24px 0; color: #374151; font-size: 16px; line-height: 1.6;">
                                Nous avons le plaisir de vous informer que votre demande d'accès à l'application <strong style="color: #f8485e;">AOO Gouvernance</strong> a été approuvée par un administrateur.
                            </p>
                            
                            <p style="margin: 0 0 32px 0; color: #374151; font-size: 16px; line-height: 1.6;">
                                Vous pouvez dès à présent vous connecter à l'application en utilisant votre compte Google.
                            </p>
                            
                            <!-- Bouton -->
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding: 8px 0;">
                                        <a href="{settings.frontend_url}" style="display: inline-block; background-color: #f8485e; color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 16px; font-weight: 600; letter-spacing: 0.3px; box-shadow: 0 2px 4px rgba(248, 72, 94, 0.3);">Accéder à l'application</a>
                                    </td>
                                </tr>
                            </table>
                            
                            <p style="margin: 32px 0 0 0; color: #6b7280; font-size: 14px; line-height: 1.6;">
                                Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :<br>
                                <a href="{settings.frontend_url}" style="color: #f8485e; word-break: break-all;">{settings.frontend_url}</a>
                            </p>
                        </td>
                    </tr>
                    
                    <!-- Séparateur -->
                    <tr>
                        <td style="padding: 0 40px;">
                            <div style="border-top: 1px solid #e5e7eb;"></div>
                        </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                        <td style="padding: 32px 40px; text-align: center;">
                            <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 14px;">
                                Cordialement,<br>
                                <strong>L'équipe AOO Gouvernance</strong>
                            </p>
                            <p style="margin: 16px 0 0 0; color: #9ca3af; font-size: 12px;">
                                Cet email a été envoyé automatiquement, merci de ne pas y répondre.
                            </p>
                        </td>
                    </tr>
                </table>
                
                <!-- Footer externe -->
                <table width="600" cellpadding="0" cellspacing="0" style="margin-top: 24px;">
                    <tr>
                        <td style="text-align: center; color: #9ca3af; font-size: 12px; line-height: 1.6;">
                            <p style="margin: 0;">&copy; 2026 AOO Gouvernance. Tous droits réservés.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
            """
            
            part1 = MIMEText(text_content, 'plain')
            part2 = MIMEText(html_content, 'html')
            msg.attach(part1)
            msg.attach(part2)
            
            # Attacher le logo en tant qu'image inline
            try:
                logo_path = Path(__file__).parent.parent.parent.parent / "aoo-gouvernance (1)" / "public" / "devo.png"
                if logo_path.exists():
                    with open(logo_path, 'rb') as f:
                        logo_data = f.read()
                    logo_image = MIMEImage(logo_data)
                    logo_image.add_header('Content-ID', '<logo_aoo>')
                    logo_image.add_header('Content-Disposition', 'inline', filename='logo.png')
                    msg.attach(logo_image)
                else:
                    logger.warning(f"Logo non trouvé : {logo_path}")
            except Exception as e:
                logger.warning(f"Impossible d'attacher le logo : {e}")
            
            server = EmailService._get_smtp_connection()
            if server:
                server.sendmail(
                    settings.smtp_from_email or settings.smtp_username,
                    to_email,
                    msg.as_string()
                )
                server.quit()
                logger.info(f"Email d'approbation envoyé à {to_email}")
                return True
            else:
                logger.warning(f"Impossible d'envoyer l'email à {to_email} - Pas de connexion SMTP")
                return False
                
        except Exception as e:
            logger.error(f"Erreur lors de l'envoi de l'email à {to_email}: {e}")
            return False
    
    @staticmethod
    def send_revocation_email(to_email: str, user_name: str) -> bool:
        """
        Envoie un email de notification de révocation d'accès.
        
        Args:
            to_email: Adresse email du destinataire
            user_name: Nom de l'utilisateur
            
        Returns:
            True si l'email a été envoyé, False sinon
        """
        if not settings.smtp_enabled:
            logger.info(f"SMTP désactivé - Email de révocation non envoyé à {to_email}")
            return False
            
        try:
            msg = MIMEMultipart('alternative')
            msg['Subject'] = "Votre accès à AOO Gouvernance a été révoqué"
            
            # Format expéditeur avec nom si disponible
            from_email = settings.smtp_from_email or settings.smtp_username
            if settings.smtp_from_name:
                msg['From'] = f"{settings.smtp_from_name} <{from_email}>"
            else:
                msg['From'] = from_email
            
            msg['To'] = to_email
            
            text_content = f"""
Bonjour {user_name},

Votre accès à l'application AOO Gouvernance a été révoqué par un administrateur.

Si vous pensez qu'il s'agit d'une erreur, veuillez contacter l'administrateur de l'application.

Cordialement,
L'équipe AOO Gouvernance
            """
            
            html_content = f"""
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Accès Révoqué - AOO Gouvernance</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header avec logo -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); padding: 50px 40px; text-align: center;">
                            <!-- Logo -->
                            <div style="margin: 0 auto 30px auto; width: 140px; height: 140px; background-color: #ffffff; border-radius: 20px; display: inline-block; padding: 15px; box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);">
                                <img src="cid:logo_aoo" alt="AOO Gouvernance" width="110" height="110" style="display: block; margin: 0 auto; object-fit: contain;" />
                            </div>
                            <h1 style="margin: 0; color: #ffffff; font-size: 32px; font-weight: 700; letter-spacing: -0.5px;">Accès Révoqué</h1>
                            <p style="margin: 12px 0 0 0; color: #ffffff; font-size: 16px; opacity: 0.9;">AOO Gouvernance</p>
                        </td>
                    </tr>
                    
                    <!-- Contenu -->
                    <tr>
                        <td style="padding: 48px 40px;">
                            <p style="margin: 0 0 24px 0; color: #374151; font-size: 16px; line-height: 1.6;">
                                Bonjour <strong style="color: #1f2937;">{user_name}</strong>,
                            </p>
                            
                            <p style="margin: 0 0 24px 0; color: #374151; font-size: 16px; line-height: 1.6;">
                                Nous vous informons que votre accès à l'application <strong style="color: #f8485e;">AOO Gouvernance</strong> a été révoqué par un administrateur.
                            </p>
                            
                            <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 16px; margin: 24px 0; border-radius: 4px;">
                                <p style="margin: 0; color: #991b1b; font-size: 14px; line-height: 1.6;">
                                    <strong>Important :</strong> Si vous pensez qu'il s'agit d'une erreur, veuillez contacter l'administrateur de l'application.
                                </p>
                            </div>
                        </td>
                    </tr>
                    
                    <!-- Séparateur -->
                    <tr>
                        <td style="padding: 0 40px;">
                            <div style="border-top: 1px solid #e5e7eb;"></div>
                        </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                        <td style="padding: 32px 40px; text-align: center;">
                            <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 14px;">
                                Cordialement,<br>
                                <strong>L'équipe AOO Gouvernance</strong>
                            </p>
                            <p style="margin: 16px 0 0 0; color: #9ca3af; font-size: 12px;">
                                Cet email a été envoyé automatiquement, merci de ne pas y répondre.
                            </p>
                        </td>
                    </tr>
                </table>
                
                <!-- Footer externe -->
                <table width="600" cellpadding="0" cellspacing="0" style="margin-top: 24px;">
                    <tr>
                        <td style="text-align: center; color: #9ca3af; font-size: 12px; line-height: 1.6;">
                            <p style="margin: 0;">&copy; 2026 AOO Gouvernance. Tous droits réservés.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
            """
            
            part1 = MIMEText(text_content, 'plain')
            part2 = MIMEText(html_content, 'html')
            msg.attach(part1)
            msg.attach(part2)
            
            # Attacher le logo en tant qu'image inline
            try:
                logo_path = Path(__file__).parent.parent.parent.parent / "aoo-gouvernance (1)" / "public" / "devo.png"
                if logo_path.exists():
                    with open(logo_path, 'rb') as f:
                        logo_data = f.read()
                    logo_image = MIMEImage(logo_data)
                    logo_image.add_header('Content-ID', '<logo_aoo>')
                    logo_image.add_header('Content-Disposition', 'inline', filename='logo.png')
                    msg.attach(logo_image)
                else:
                    logger.warning(f"Logo non trouvé : {logo_path}")
            except Exception as e:
                logger.warning(f"Impossible d'attacher le logo : {e}")
            
            server = EmailService._get_smtp_connection()
            if server:
                server.sendmail(
                    settings.smtp_from_email or settings.smtp_username,
                    to_email,
                    msg.as_string()
                )
                server.quit()
                logger.info(f"Email de révocation envoyé à {to_email}")
                return True
            else:
                logger.warning(f"Impossible d'envoyer l'email à {to_email} - Pas de connexion SMTP")
                return False
                
        except Exception as e:
            logger.error(f"Erreur lors de l'envoi de l'email à {to_email}: {e}")
            return False


# Instance singleton
email_service = EmailService()
