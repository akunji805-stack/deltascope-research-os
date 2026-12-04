@echo off
cd /d "%~dp0"
title DELTASCOPE Platform Launcher
echo ===================================================================
echo   DELTASCOPE - AI-Powered Research ^& Data Intelligence Workspace
echo ===================================================================
echo.

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
    echo [OK] Backend Server ^(FastAPI :8000^) is already running.
) else (
    echo [..] Launching Backend Server ^(FastAPI on Port 8000^)...
    start "DELTASCOPE Backend (FastAPI)" cmd /c ""%~dp0run_backend.bat""
)

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
    echo [OK] Frontend Server ^(Next.js :3000^) is already running.
) else (
    echo [..] Launching Frontend Application ^(Next.js on Port 3000^)...
    start "DELTASCOPE Frontend (Next.js)" cmd /c ""%~dp0run_frontend.bat""
)

echo.
echo Waiting for DELTASCOPE Workspace ^(http://localhost:3000^) to respond...
powershell -NoProfile -Command "$ready=$false; for($i=0; $i -lt 35; $i++){ try { $r=Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 2; if($r.StatusCode -eq 200){ $ready=$true; break } } catch {}; Start-Sleep -Seconds 1 }; if($ready){ Start-Process 'http://localhost:3000' } else { Start-Process '%~dp0index.html' }"

echo.
echo ===================================================================
echo   DELTASCOPE opened in your default browser!
echo   1. Workspace App: http://localhost:3000
echo   2. Backend API:   http://127.0.0.1:8000
echo   3. Browser Index: index.html
echo ===================================================================
timeout /t 4 >nul
