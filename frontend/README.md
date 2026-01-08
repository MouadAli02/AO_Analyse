# Frontend - Tender Tracking System

Ce projet est l'interface utilisateur (frontend) pour le système de suivi des appels d'offres (Tender Tracking System), construit avec React, Vite, TypeScript et Tailwind CSS. Il s'intègre avec le backend Agent OCR AI pour l'analyse documentaire automatisée.

## Fonctionnalités

- Interface web pour gérer les documents et les appels d'offres
- Téléchargement et visualisation des fichiers traités
- Intégration avec l'API backend pour l'OCR et l'analyse IA
- Design responsive avec Tailwind CSS

## Technologies utilisées

- **React** : Bibliothèque pour construire l'interface utilisateur
- **Vite** : Outil de build rapide pour le développement
- **TypeScript** : Typage statique pour JavaScript
- **Tailwind CSS** : Framework CSS utilitaire
- **React Router** : Routage côté client
- **Lucide React** : Icônes SVG
- **JSZip** : Gestion des archives ZIP
- **File Saver** : Téléchargement de fichiers

## Installation

1. Assurez-vous d'avoir Node.js installé (version 18 ou supérieure).
2. Naviguez vers le dossier frontend :
   ```bash
   cd frontend
   ```
3. Installez les dépendances :
   ```bash
   npm install
   ```

## Scripts disponibles

- `npm run dev` : Lance le serveur de développement sur http://localhost:3000
- `npm run build` : Construit l'application pour la production
- `npm run lint` : Vérifie le code avec ESLint
- `npm run preview` : Prévisualise la version de production
- `npm run typecheck` : Vérifie les types TypeScript

## Configuration

Le frontend est configuré pour proxy les requêtes API vers le backend sur `http://localhost:8000`. Assurez-vous que le backend est en cours d'exécution.

## Structure du projet

```
frontend/
├── public/                 # Fichiers statiques
├── src/
│   ├── components/         # Composants React
│   ├── hooks/              # Hooks personnalisés
│   ├── pages/              # Pages de l'application
│   ├── services/           # Services pour les appels API
│   └── utils/              # Utilitaires
├── Dockerfile              # Configuration Docker
├── nginx.conf              # Configuration Nginx pour la production
├── package.json            # Dépendances et scripts
├── tailwind.config.js      # Configuration Tailwind CSS
├── tsconfig.json           # Configuration TypeScript
└── vite.config.ts          # Configuration Vite
```

## Développement

1. Lancez le backend (voir README du backend).
2. Lancez le frontend en mode développement :
   ```bash
   npm run dev
   ```
3. Ouvrez http://localhost:3000 dans votre navigateur.

## Build et déploiement

Pour construire l'application pour la production :
```bash
npm run build
```

Le build est optimisé et prêt à être servi par un serveur web statique.

## Contribution

1. Forkez le projet
2. Créez une branche pour votre fonctionnalité
3. Commitez vos changements
4. Poussez vers la branche
5. Ouvrez une Pull Request
