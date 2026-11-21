@echo off
title DELTASCOPE API Server (FastAPI)
echo ====================================================
echo Starting DELTASCOPE Backend Server on http://127.0.0.1:8000
echo ====================================================
set PYTHONPATH=backend
python backend\app\main.py
pause
