# 📧 Guide de Configuration Email

## 🎯 Option 1 : SendGrid (Recommandé)

### Avantages
- ✅ **Gratuit** jusqu'à 100 emails/jour
- ✅ Très fiable et rapide
- ✅ Configuration simple
- ✅ Pas besoin de OAuth2
- ✅ Statistiques d'envoi

### Configuration SendGrid

#### 1. Créer un compte
1. Allez sur https://sendgrid.com/
2. Créez un compte gratuit
3. Vérifiez votre email

#### 2. Créer une API Key
1. Allez dans **Settings** → **API Keys**
2. Cliquez sur **Create API Key**
3. Nom : `AOO-Gouvernance`
4. Permissions : **Full Access** ou **Mail Send**
5. Copiez la clé API (elle ne sera affichée qu'une fois !)

#### 3. Configuration dans `.env`
```env
SMTP_ENABLED=true
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USERNAME=apikey
SMTP_PASSWORD=SG.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
SMTP_USE_TLS=true
SMTP_FROM_EMAIL=votre-email@domaine.com
```

⚠️ **Important** : 
- `SMTP_USERNAME` doit être exactement `apikey` (mot littéral)
- `SMTP_PASSWORD` = votre clé API SendGrid
- `SMTP_FROM_EMAIL` = l'email vérifié dans SendGrid

#### 4. Vérifier votre email expéditeur
1. Dans SendGrid : **Settings** → **Sender Authentication**
2. Choisir **Single Sender Verification** (gratuit)
3. Remplir vos informations
4. Vérifier l'email reçu

---

## 🎯 Option 2 : Mailgun (Gratuit - 5000 emails/mois pendant 3 mois)

### Configuration Mailgun

#### 1. Créer un compte
https://www.mailgun.com/

#### 2. Configuration dans `.env`
```env
SMTP_ENABLED=true
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USERNAME=postmaster@votre-sandbox.mailgun.org
SMTP_PASSWORD=votre-mot-de-passe-mailgun
SMTP_USE_TLS=true
SMTP_FROM_EMAIL=no-reply@votre-domaine.com
```

---

## 🎯 Option 3 : Brevo (ex-Sendinblue) (Gratuit - 300 emails/jour)

### Configuration Brevo

#### 1. Créer un compte
https://www.brevo.com/

#### 2. Configuration dans `.env`
```env
SMTP_ENABLED=true
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USERNAME=votre-email@exemple.com
SMTP_PASSWORD=votre-cle-api-brevo
SMTP_USE_TLS=true
SMTP_FROM_EMAIL=no-reply@votre-domaine.com
```

---

## 🎯 Option 4 : Mailtrap (Pour Tests Uniquement)

Idéal pour tester sans envoyer de vrais emails.

### Configuration Mailtrap

#### 1. Créer un compte
https://mailtrap.io/

#### 2. Configuration dans `.env`
```env
SMTP_ENABLED=true
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USERNAME=votre-username-mailtrap
SMTP_PASSWORD=votre-password-mailtrap
SMTP_USE_TLS=true
SMTP_FROM_EMAIL=test@example.com
```

---

## 🎯 Option 5 : Gmail avec OAuth2 (Complexe)

Si vous voulez vraiment utiliser Gmail de manière sécurisée, vous devez implémenter OAuth2.

**Cette option nécessite des modifications importantes du code.** Contactez-moi si vous voulez cette option.

---

## 🧪 Test de l'envoi d'email

Une fois configuré, créez ce fichier de test :

```python
# backend/test_email.py
import asyncio
from app.services.email_service import email_service

async def test():
    success = email_service.send_approval_email(
        to_email="votre-email@exemple.com",
        user_name="Test User"
    )
    print(f"Email envoyé : {success}")

asyncio.run(test())
```

Exécutez :
```bash
cd backend
python test_email.py
```

---

## ✅ Ma Recommandation

**Pour la production** : **SendGrid**
- Plan gratuit généreux (100/jour)
- Très fiable
- Configuration simple
- API moderne

**Pour les tests** : **Mailtrap**
- Capture tous les emails
- Aucun risque d'envoi accidentel
- Interface de prévisualisation

---

## 📝 Configuration Finale

1. Choisissez un service ci-dessus
2. Créez un compte
3. Obtenez vos credentials
4. Modifiez le fichier `.env`
5. Redémarrez le backend
6. Testez avec `test_email.py`

---

## ❓ Besoin d'aide ?

Si vous avez des questions sur la configuration d'un service spécifique, n'hésitez pas à demander !
