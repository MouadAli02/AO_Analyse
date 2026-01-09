# Sécurité du projet AO Backend

Ce document décrit les mesures de sécurité appliquées dans le projet AO Backend (FastAPI + React).

---

## 1. Authentification & Autorisation

- **OAuth2 Google** : Authentification via Google, évite la gestion des mots de passe.
- **JWT Access Token** :
  - Durée de vie courte (15 minutes)
  - Stocké côté client (localStorage)
  - Utilisé pour authentifier chaque requête API
- **Refresh Token** :
  - Durée longue (7 jours)
  - Stocké en cookie HTTP-Only (inaccessible JS, protection XSS)
  - Rotation à chaque refresh (ancien révoqué, nouveau généré)
  - Révocable (logout, admin, compromission)
- **Admin & Whitelist** :
  - Rôle admin géré en base
  - Whitelist par domaine/email pour auto-approbation
  - Admin peut approuver/révoquer les accès

---

## 2. Stockage des secrets

- **Clés JWT** :
  - Stockées dans `.env` (jamais dans le code ou Git)
  - Clé forte (32 bytes minimum, générée aléatoirement)
- **Google OAuth** :
  - Stockée dans `.env`, jamais exposée côté client

---

## 3. Sécurité des tokens

- **Access Token** :
  - Expire rapidement (15min)
  - Portée limitée (pas de refresh, pas de permissions admin)
- **Refresh Token** :
  - Cookie HTTP-Only, `SameSite=Lax`, `Secure` en production
  - Rotation à chaque utilisation
  - Révocation possible (logout, logout-all, admin)
- **Vérification côté serveur** :
  - Tous les tokens sont vérifiés côté backend
  - Les refresh tokens sont stockés/revérifiés en base

---

## 4. Protection contre les attaques

- **XSS** :
  - Refresh token jamais accessible en JS
  - Données utilisateur filtrées côté backend
- **CSRF** :
  - Cookies `SameSite=Lax` pour limiter l'envoi cross-site
  - Endpoints critiques en POST
- **Brute force** :
  - Rate limiting (100 requêtes/minute)
- **SQL Injection** :
  - ORM SQLAlchemy (requêtes paramétrées)
- **Fuite de données** :
  - Pas de données sensibles dans les logs
  - Pas de token dans les URLs (sauf access token, court)

---

## 5. Bonnes pratiques

- **Clés et secrets** : Jamais dans le code, toujours dans `.env` ou un secret manager
- **HTTPS** : Obligatoire en production (cookies `secure`)
- **Mises à jour** : Dépendances régulièrement mises à jour
- **Logs** : Niveau configurable, pas de log de tokens ou secrets
- **Audit** : Actions admin loggées (audit trail possible)

---

## 6. Points à surveiller

- **Ne jamais exposer le refresh token côté client**
- **Changer la clé JWT en production**
- **Limiter les permissions admin**
- **Vérifier les dépendances pour vulnérabilités**

---

## 7. Pour aller plus loin

- Intégration d'un scanner antivirus (optionnel)
- Surveillance des accès et alertes
- Audit trail complet
- Tests de sécurité automatisés (OWASP ZAP, etc.)

---

**Contact sécurité** : 
