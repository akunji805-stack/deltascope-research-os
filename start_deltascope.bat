@echo off
title DELTASCOPE Platform Launcher
echo ===================================================================
echo   DELTASCOPE — AI-Powered Research & Data Intelligence Workspace
echo ===================================================================
echo.
echo Launching Backend Server (FastAPI on Port 8000)...
start "DELTASCOPE Backend (FastAPI)" cmd /c "run_backend.bat"

echo Launching Frontend Application (Next.js on Port 3000)...
start "DELTASCOPE Frontend (Next.js)" cmd /c "run_frontend.bat"

echo.
echo ===================================================================
echo Both servers are starting up!
echo 1. Backend API:  http://127.0.0.1:8000
echo 2. Frontend App: http://localhost:3000
echo.
echo Once loaded, click the '3m 30s Golden Tour' button in your browser
echo to experience the complete judge workflow!
echo ===================================================================
pause
