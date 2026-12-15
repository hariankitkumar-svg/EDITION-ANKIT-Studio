@echo off
title EDITION ANKIT — AI Video Editing & Creator Studio (Production Server)
cd /d "%~dp0"

echo ============================================================
echo   EDITION ANKIT Studio — Starting High-Concurrency Server
echo ============================================================

set "PY_EXE="
if exist "%~dp0.venv\Scripts\python.exe" set "PY_EXE=%~dp0.venv\Scripts\python.exe"
if "%PY_EXE%"=="" if exist "%~dp0..\kinetix-studio\.venv\Scripts\python.exe" set "PY_EXE=%~dp0..\kinetix-studio\.venv\Scripts\python.exe"
if "%PY_EXE%"=="" if exist "%USERPROFILE%\.gemini\antigravity\scratch\kinetix-studio\.venv\Scripts\python.exe" set "PY_EXE=%USERPROFILE%\.gemini\antigravity\scratch\kinetix-studio\.venv\Scripts\python.exe"

if "%PY_EXE%"=="" (
    where python >nul 2>nul
    if %errorlevel%==0 (
        set "PY_EXE=python"
    ) else (
        echo [!] Python environment not found. Running SETUP_FIRST_TIME.bat...
        call "%~dp0SETUP_FIRST_TIME.bat"
        set "PY_EXE=%~dp0.venv\Scripts\python.exe"
    )
)

echo [+] Using Python: %PY_EXE%
echo [+] Opening http://127.0.0.1:8000 in 2 seconds...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:8000"

"%PY_EXE%" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --backlog 2048 --limit-concurrency 10000
pause
