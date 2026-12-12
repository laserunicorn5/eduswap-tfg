@echo off
cd /d "%~dp0"
title EduSwap Launcher

echo ============================================
echo   EduSwap - University Skill Sharing MVP
echo ============================================

if not exist "server\.env" (
    echo [WARNING] server\.env not found!
    echo Copy server\.env.example to server\.env and add your DATABASE_URL first.
    pause
    exit /b 1
)

echo [1/3] Checking Backend dependencies...
cd /d "%~dp0server"
if not exist "node_modules" call npm install

echo [2/3] Checking Frontend dependencies...
cd /d "%~dp0client"
if not exist "node_modules" call npm install

echo [3/3] Starting Express API (port 5000) and React Client (port 5173)...
start "EduSwap Backend" cmd /k "cd /d "%~dp0server" && npm start"
timeout /t 3 /nobreak >nul
start "EduSwap Frontend" cmd /k "cd /d "%~dp0client" && npm run dev"

echo.
echo Both servers are starting! Open http://localhost:5173 in your browser.
pause
