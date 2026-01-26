# Diagramme de Classe & Architecture – Backend OCR-AI

## 1. Vue d’ensemble de l’architecture

Le backend du projet OCR-AI est construit autour de FastAPI, SQLAlchemy (async), Pydantic et une organisation modulaire inspirée de la Clean Architecture.

### Structure principale

```
backend/
├── app/
│   ├── api/v1/           # Endpoints REST (appels d'offres, documents, auth, admin, health)
│   ├── core/             # Utilitaires (permissions, exceptions, logging, dependencies)
│   ├── models/           # Modèles SQLAlchemy (AppelOffre, Document, ExtractionOCR, AuditLog, User, Permission)
│   ├── schemas/          # Schémas Pydantic (validation des données)
│   ├── services/         # Logique métier (AOService, UploadService, ParserService, WatchdogService, EmailService)
│   ├── config.py         # Configuration centralisée
│   ├── database.py       # Connexion PostgreSQL async
│   └── main.py           # Point d'entrée FastAPI
├── alembic/              # Migrations DB
├── tests/                # Tests unitaires et d'intégration
```

---

## 2. Diagramme de classe simplifié

### Principales entités

- **AppelOffre** : Représente un appel d'offres (ID, numéro, statut, données extraites, documents associés)
- **Document** : Fichier lié à un AO (type, enveloppe, section, index, chemin, métadonnées)
- **ExtractionOCR** : Résultat d'extraction OCR (JSON structuré, liens vers AO)
- **DonneesMetier** : Données métier extraites (liées à AO)
- **User** : Utilisateur (ID, email, rôles, permissions)
- **AOUserPermission** : Permissions d'accès d'un utilisateur à un AO
- **AuditLog** : Journalisation des actions sensibles

### Relations

- Un **AppelOffre** possède plusieurs **Document** et une ou plusieurs **ExtractionOCR**.
- Un **User** peut avoir plusieurs **AOUserPermission** (accès, édition, upload, admin).
- Les **AuditLog** sont liés à des actions sur AO, Document ou User.

---

## 3. Description des modules

### API (api/v1/)
- Expose les endpoints REST pour le frontend : gestion AO, upload/download documents, authentification, administration, health check.

### Core
- Permissions : gestion fine des accès (lecture, édition, upload, admin)
- Exceptions : gestion des erreurs custom (AO non trouvé, fichier invalide, etc.)
- Logging : logs structurés pour audit et debug
- Dependencies : injection de dépendances FastAPI

### Models
- SQLAlchemy ORM, mapping des tables principales (AppelOffre, Document, User, ExtractionOCR, AuditLog, Permission)

### Schemas
- Pydantic, validation stricte des données entrantes/sortantes (API, services)

### Services
- AOService : logique métier AO (CRUD, statuts, accès)
- UploadService : gestion des fichiers, validation, stockage
- ParserService : parsing et validation des JSON OCR
- WatchdogService : surveillance des dossiers input/output
- EmailService : notifications email (admin, utilisateurs)

---

## 4. Flux de données

1. **Upload document** :
   - Frontend → Endpoint API → UploadService → Stockage → WatchdogService → ExtractionOCR → ParserService → AppelOffre
2. **Consultation AO** :
   - Frontend → Endpoint API → AOService → Models → Schemas → Réponse JSON
3. **Permissions** :
   - Vérification via Core/Permissions et AOUserPermission avant chaque action sensible
4. **Audit** :
   - Toute action sensible est loguée via AuditLog

---

## 5. Points forts de l’architecture

- Séparation claire des responsabilités (API, services, modèles, schémas, core)
- Validation stricte des données (Pydantic)
- Sécurité renforcée (permissions, exceptions, audit)
- Extensibilité (ajout facile de nouveaux services ou endpoints)
- Utilisation de l’asynchrone pour la scalabilité

---

## 6. Représentation visuelle (simplifiée)

```
[Frontend]
    |
[API Endpoints]
    |
[Services Métiers] <-> [Models ORM]
    |
[Schemas Pydantic]
    |
[Database PostgreSQL]
    |
[AuditLog]
```

---

*Ce document explique la structure et les relations principales du backend OCR-AI. Pour un diagramme UML détaillé, il est recommandé d’utiliser un outil comme dbdiagram.io ou diagrams.net en se basant sur les modèles SQLAlchemy.*
