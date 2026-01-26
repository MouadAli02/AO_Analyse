# Architecture du dossier agent ocr_ai/

## 1. Vue d’ensemble

Le dossier agent ocr_ai/ regroupe l’agent d’orchestration, les services métiers et les utilitaires nécessaires à l’automatisation et à l’intégration avec le backend OCR-AI.

### Structure typique
```
agent ocr_ai/
├── cli/                # Commandes CLI pour l’agent
├── config/             # Configuration centralisée (env, settings)
├── domain/             # Logique métier (entités, règles)
├── infrastructure/     # Accès aux ressources externes (DB, API, fichiers)
├── orchestrator/       # Orchestration des tâches, scheduling, workers
├── services/           # Services métiers (extraction, analyse, notifications)
├── __init__.py         # Initialisation du module
├── requirements.txt    # Dépendances Python
├── Dockerfile          # Build Docker
```

## 2. Principaux modules
- **orchestrator/** : point d’entrée, gestion des workflows, scheduling, triggers
- **services/** : logique métier (extraction, analyse, notifications, etc.)
- **domain/** : entités métiers, règles de validation, objets de transfert
- **infrastructure/** : accès DB, API externes, gestion fichiers
- **config/** : centralisation des paramètres, gestion des secrets/env
- **cli/** : outils de lancement, scripts d’administration

## 3. Flux de données
1. Orchestrator déclenche une tâche (ex : extraction OCR)
2. Appel du service métier concerné
3. Accès aux ressources via infrastructure/
4. Résultat stocké ou transmis au backend

## 4. Points forts
- Séparation claire des responsabilités
- Extensible (ajout de nouveaux services ou workflows)
- Centralisation de la configuration

---

*Pour un diagramme UML détaillé, utiliser un outil comme diagrams.net ou dbdiagram.io en se basant sur les entités de domain/ et orchestrator/.*
