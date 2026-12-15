@echo off
title EDITION ANKIT — First-Time Environment Setup
cd /d "%~dp0"

echo ============================================================
echo   EDITION ANKIT Studio — Creating Virtual Environment
echo ============================================================

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python 3.10+ not found in PATH!
    echo Please install Python from https://www.python.org/downloads/ and check "Add Python to PATH".
    pause
    exit /b 1
)

if not exist ".venv" (
    echo [1/3] Creating .venv...
    python -m venv .venv
)

echo [2/3] Upgrading pip...
".venv\Scripts\python.exe" -m pip install --upgrade pip

echo [3/3] Installing all studio dependencies from requirements.txt...
".venv\Scripts\pip.exe" install -r requirements.txt

echo.
echo ============================================================
echo   SETUP COMPLETE! Now double-click START_EDITION_ANKIT.bat
echo ============================================================
pause
