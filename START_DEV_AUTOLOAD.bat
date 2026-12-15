@echo off
title EDITION ANKIT — Developer Auto-Reload Mode (Edit & Save Instantly!)
cd /d "%~dp0"

echo ============================================================
echo   EDITION ANKIT — Developer Live-Reload Server
echo   Any edit you save in backend/ or frontend/ updates live!
echo ============================================================

set "PY_EXE="
if exist "%~dp0.venv\Scripts\python.exe" set "PY_EXE=%~dp0.venv\Scripts\python.exe"
if "%PY_EXE%"=="" if exist "%~dp0..\kinetix-studio\.venv\Scripts\python.exe" set "PY_EXE=%~dp0..\kinetix-studio\.venv\Scripts\python.exe"
if "%PY_EXE%"=="" if exist "%USERPROFILE%\.gemini\antigravity\scratch\kinetix-studio\.venv\Scripts\python.exe" set "PY_EXE=%USERPROFILE%\.gemini\antigravity\scratch\kinetix-studio\.venv\Scripts\python.exe"
if "%PY_EXE%"=="" set "PY_EXE=python"

echo [+] Using Python: %PY_EXE%
echo [+] Server URL:   http://127.0.0.1:8000
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:8000"

"%PY_EXE%" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend
pause
