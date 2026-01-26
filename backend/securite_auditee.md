# Sécurisation Backend OCR-AI – Points d’Amélioration

Ce document liste les recommandations concrètes pour renforcer la sécurité du backend et limiter les risques d’attaques ou d’exploitation de vulnérabilités.

---

## 1. Authentification & Autorisation
- **Activer l’authentification obligatoire** sur tous les endpoints sensibles (CRUD AO, upload/download, admin).
- **Utiliser JWT** ou OAuth2 pour la gestion des sessions et tokens d’accès.
- **Expiration des tokens** : imposer une durée de vie courte et un refresh sécurisé.
- **Vérifier systématiquement les permissions** (lecture, édition, upload, admin) avant chaque action.
- **Limiter les endpoints publics** au strict nécessaire (ex : health check).

## 2. Validation & Sanitation des Entrées
- **Valider tous les inputs** avec Pydantic (types, formats, tailles, valeurs autorisées).
- **Sanitizer les champs texte** pour éviter l’injection SQL, XSS, ou commandes système.
- **Limiter la taille des payloads** (body, fichiers uploadés) pour éviter les attaques DoS.
- **Vérifier le type MIME et l’extension** des fichiers uploadés.

## 3. Sécurité des Fichiers & Stockage
- **Stocker les fichiers uploadés** dans un dossier non accessible publiquement.
- **Renommer les fichiers** à l’upload pour éviter l’exécution arbitraire.
- **Scanner les fichiers** (antivirus, magic bytes) avant traitement.
- **Limiter les extensions autorisées** (PDF, images, etc.).

## 4. Sécurité API & Réseau
- **Activer CORS** strictement (origines autorisées uniquement).
- **Limiter le nombre de requêtes** (rate limiting, ex : SlowAPI).
- **Activer HTTPS** en production (certificats SSL/TLS valides).
- **Masquer les messages d’erreur détaillés** en production (logs internes uniquement).
- **Désactiver l’auto-reload** et le debug en production.

## 5. Sécurité Base de Données
- **Utiliser des comptes DB à privilèges minimaux** (pas de superuser pour l’app).
- **Échapper toutes les requêtes SQL** (utiliser l’ORM, jamais de SQL brut non paramétré).
- **Sauvegarder régulièrement la base** et chiffrer les dumps sensibles.

## 6. Logs & Audit
- **Logger toutes les actions sensibles** (login, upload, suppression, modification, accès admin).
- **Stocker les logs** dans un dossier sécurisé, non accessible publiquement.
- **Surveiller les logs** pour détecter les comportements anormaux (tentatives d’intrusion, brute force, etc.).

## 7. Mises à jour & Dépendances
- **Mettre à jour régulièrement** les dépendances (FastAPI, SQLAlchemy, Pydantic, etc.).
- **Utiliser des outils d’audit** (pip-audit, safety, dependabot) pour détecter les vulnérabilités connues.

## 8. Tests & Audit de Sécurité
- **Mettre en place des tests automatisés** pour les scénarios d’attaque courants (injection, XSS, CSRF, etc.).
- **Faire un audit de sécurité régulier** (outils SAST, pentest, bug bounty).

## 9. Sécurité DevOps
- **Ne jamais stocker de secrets** (mots de passe, clés API) en clair dans le code ou le repo.
- **Utiliser des variables d’environnement** ou un gestionnaire de secrets (Vault, AWS Secrets Manager).
- **Restreindre l’accès SSH/FTP** aux serveurs de production.

---

## 10. Checklist rapide
- [ ] Authentification obligatoire partout
- [ ] Permissions vérifiées à chaque action
- [ ] Validation stricte des inputs
- [ ] Limitation des uploads et payloads
- [ ] CORS et HTTPS activés
- [ ] Logs et audit en place
- [ ] Mises à jour régulières
- [ ] Secrets hors du code

---

*Appliquer ces recommandations est essentiel pour garantir la sécurité et la robustesse de l’application face aux menaces modernes.*
