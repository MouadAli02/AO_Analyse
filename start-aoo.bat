@echo off
REM Script de démarrage pour AOO Gouvernance (Windows)
REM Ce script démarre le backend et le nouveau frontend

echo.
echo ========================================
echo    Demarrage de AOO Gouvernance
echo ========================================
echo.

REM Démarrer le backend dans un nouveau terminal
echo [Backend] Demarrage...
start "AOO Backend" cmd /k "cd backend && uvicorn app.main:app --reload --port 8000"
timeout /t 3 /nobreak >nul
echo [Backend] Demarre sur http://localhost:8000
echo.

REM Démarrer le frontend dans un nouveau terminal
echo [Frontend] Demarrage...
start "AOO Frontend" cmd /k "cd ""aoo-gouvernance (1)"" && npm run dev"
echo [Frontend] Demarre sur http://localhost:5173
echo.

echo ========================================
echo   Tous les services sont demarres !
echo ========================================
echo.
echo Backend:  http://localhost:8000
echo API Docs: http://localhost:8000/docs
echo Frontend: http://localhost:5173
echo.
echo Fermez les fenetres pour arreter les services
echo.

pause
