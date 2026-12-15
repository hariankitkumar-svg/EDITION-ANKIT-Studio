@echo off
title EDITION ANKIT Studio — GitHub Sync & Push
set "PATH=%LOCALAPPDATA%\Programs\MinGit\cmd;%LOCALAPPDATA%\Programs\GitHubCLI\bin;%PATH%"
cd /d "%~dp0"

echo ============================================================
echo   EDITION ANKIT STUDIO — GITHUB SYNC ^& PUSH
echo ============================================================
echo.

gh auth status >nul 2>&1
if errorlevel 1 (
    echo [1/3] Signing in to GitHub via Browser...
    gh auth login --hostname github.com --git-protocol https --web
)

git add -A
git diff --cached --quiet
if errorlevel 1 (
    set /p MSG="Enter commit message (or press Enter for 'Update EDITION ANKIT Studio'): "
    if "%MSG%"=="" set "MSG=Update EDITION ANKIT Studio"
    git commit -m "%MSG%"
) else (
    echo [Info] Working tree clean — no new local file changes to commit.
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo [2/3] Creating GitHub repository EDITION-ANKIT-Studio and pushing...
    gh repo create EDITION-ANKIT-Studio --private --source=. --remote=origin --push
) else (
    echo [3/3] Pushing latest commits to GitHub origin/main...
    git push -u origin main
)

echo.
echo Done!
pause
