@echo off
cd /d "%~dp0"
title DELTASCOPE API Server (FastAPI)
echo ====================================================
echo Starting DELTASCOPE Backend Server on http://127.0.0.1:8000
echo ====================================================
set PYTHONPATH=%~dp0backend
python "%~dp0backend\app\main.py"
pause
