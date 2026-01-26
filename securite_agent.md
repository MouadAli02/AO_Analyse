# Sécurisation de l’agent (agent ocr_ai/)

Ce document liste les recommandations pour sécuriser l’agent/orchestrateur Python du dossier agent ocr_ai/.

---

## 1. Sécurité des communications
- Utiliser HTTPS pour toutes les requêtes vers le backend ou des APIs externes
- Valider les certificats SSL/TLS
- Ne jamais transmettre de secrets ou tokens en clair

## 2. Sécurité des fichiers et données
- Stocker les fichiers temporaires dans des dossiers non publics
- Nettoyer les fichiers temporaires après usage
- Limiter les extensions et tailles des fichiers traités

## 3. Sécurité du code
- Valider toutes les entrées (paramètres, fichiers, API)
- Protéger contre l’injection de commandes (jamais d’os.system avec des entrées utilisateur)
- Utiliser des exceptions spécifiques et loguer les erreurs critiques

## 4. Sécurité opérationnelle
- Ne jamais stocker de secrets en dur dans le code
- Utiliser des variables d’environnement ou un gestionnaire de secrets
- Restreindre les accès aux logs et fichiers sensibles
- Mettre à jour régulièrement les dépendances (pip-audit, safety)

## 5. Monitoring et audit
- Logger toutes les actions critiques (déclenchement de tâches, erreurs, accès aux ressources)
- Surveiller les logs pour détecter les comportements anormaux

---

*Appliquer ces recommandations est essentiel pour garantir la sécurité de l’agent et limiter les risques d’exploitation.*
