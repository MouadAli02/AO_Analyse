#!/bin/bash

# Script de démarrage pour AOO Gouvernance
# Ce script démarre le backend et le nouveau frontend

echo "🚀 Démarrage de AOO Gouvernance..."

# Couleurs pour les messages
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Démarrer le backend
echo -e "${BLUE}📦 Démarrage du backend...${NC}"
cd backend
uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!
echo -e "${GREEN}✅ Backend démarré (PID: $BACKEND_PID)${NC}"

# Attendre que le backend soit prêt
sleep 3

# Démarrer le frontend
echo -e "${BLUE}🎨 Démarrage du frontend...${NC}"
cd "../aoo-gouvernance (1)"
npm run dev &
FRONTEND_PID=$!
echo -e "${GREEN}✅ Frontend démarré (PID: $FRONTEND_PID)${NC}"

echo ""
echo "=========================================="
echo "🎉 Tous les services sont démarrés !"
echo "=========================================="
echo "Backend:  http://localhost:8000"
echo "API Docs: http://localhost:8000/docs"
echo "Frontend: http://localhost:5173"
echo "=========================================="
echo ""
echo "Pour arrêter les services : Ctrl+C"
echo ""

# Attendre l'interruption
wait
