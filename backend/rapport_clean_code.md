# Rapport Clean Code – Backend OCR-AI

## 1. Fonctions et classes non utilisées

| Fichier | Ligne | Élément | Commentaire |
|---------|-------|---------|-------------|
| config.py | 29, 51, 75, 96, 125 | parse_cors_origins, create_dirs, parse_list_config, create_log_dir, parse_allowed_lists | Plusieurs méthodes de validation/configuration ne semblent pas appelées ailleurs (à vérifier si elles sont référencées dynamiquement). |
| core/permissions.py | 43 | get_items | Fonction interne non utilisée, probablement vestige d’un exemple. |
| models/* | - | __repr__ | Surcharges __repr__ rarement utilisées dans l’API, à garder si besoin debug/log, sinon à retirer. |
| services/email_service.py | 20 | _get_smtp_connection | Fonction interne, vérifier si elle est utilisée par les méthodes publiques. |
| services/parser_service.py | 287 | detect_document_type | Fonction utilitaire, vérifier si elle est appelée dans le flux principal. |
| services/upload_service.py | 167 | _extract_ao_id_from_filename | Fonction privée, vérifier si elle est utilisée. |

## 2. Fonctions redondantes / logique dupliquée

| Fichier | Ligne | Élément | Commentaire |
|---------|-------|---------|-------------|
| models/* | - | __repr__ | Tous les modèles SQLAlchemy redéfinissent __repr__ de façon similaire. Centraliser via une classe de base. |
| core/permissions.py | 231, 237 | user_can_access_ao, user_can_edit_envelope | Logique d’accès potentiellement dupliquée, à factoriser. |
| main.py | 136-176 | Handlers d’exceptions | Les handlers d’exceptions FastAPI sont très similaires, possibilité de factoriser via une fonction générique. |

## 3. Violations majeures Clean Code

| Fichier | Ligne | Élément | Commentaire |
|---------|-------|---------|-------------|
| main.py | 57 | on_file_detected | Fonction imbriquée, difficile à tester et relire. Préférer une fonction au niveau module. |
| main.py | 136-176 | Handlers d’exceptions | Beaucoup de duplication, manque de mutualisation. |
| config.py | 29+ | Méthodes de validation | Noms peu explicites, docstrings absentes ou incomplètes. |
| api/services | - | Fonctions > 50 lignes | Plusieurs méthodes métiers très longues (ex : create_ao, update_appel_offre). À découper pour lisibilité. |
| core/exceptions.py | - | Exceptions | Exceptions custom bien définies, mais certains cas d’usage pourraient être mieux typés (ex : AppException trop générique). |
| schemas/* | - | Classes Pydantic | Beaucoup de classes très similaires, possibilité de factoriser certains champs communs. |
| models/* | - | Champs | Certains champs de modèles n’ont pas de docstring ou de commentaire, ce qui nuit à la compréhension. |

---

## 4. Recommandations globales Clean Code

- **Factoriser le code dupliqué** : Centraliser les méthodes utilitaires (__repr__, handlers d’exceptions, logique d’accès).
- **Découper les fonctions longues** : Viser des fonctions < 40 lignes, avec une seule responsabilité.
- **Nommage explicite** : Privilégier des noms de fonctions/classe/variable explicites et des docstrings systématiques.
- **Exceptions** : Utiliser des exceptions spécifiques et documentées, éviter les AppException génériques.
- **Suppression du code mort** : Supprimer les fonctions/classes non utilisées ou commenter leur utilité si usage futur prévu.
- **Tests unitaires** : Couvrir les services métiers et les handlers d’exceptions.
- **Validation stricte** : Continuer à utiliser Pydantic pour la validation, mais factoriser les schémas redondants.
- **Logging** : S’assurer que tous les points critiques (erreurs, actions sensibles) sont bien logués de façon structurée.

---

## 5. Points forts

- Architecture modulaire (API, services, modèles, schémas séparés)
- Utilisation de FastAPI, SQLAlchemy async, Pydantic
- Sécurité (CORS, validation, exceptions custom)
- Logging structuré

---

## 6. Points d’amélioration prioritaires

1. **Réduire la duplication** (handlers, utilitaires, schémas)
2. **Découper les fonctions/services trop longs**
3. **Documenter systématiquement le code**
4. **Supprimer ou justifier le code non utilisé**
5. **Factoriser les schémas Pydantic et modèles SQLAlchemy**

---

*Ce rapport est à partager à l’équipe technique pour planifier une refonte progressive et garantir la maintenabilité du backend.*
