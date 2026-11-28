@echo off
cd /d "%~dp0"

echo ============================================================
echo   ONETORIA x OpenMMO - Windows Docker Launcher
echo ============================================================

where docker >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Docker Desktop is not installed or not in PATH.
  pause
  exit /b 1
)

if not exist ".env" (
  echo [INFO] Creating .env from .env.example ...
  copy /Y ".env.example" ".env" >nul
  echo [ACTION] Please enter SUPABASE_SERVICE_ROLE_KEY and BRIDGE_SECRET in .env, save it, then run this script again.
  start "" notepad.exe "%~dp0.env"
  pause
  exit /b 0
)

if not exist "terrain" mkdir terrain
if not exist "certs" mkdir certs

echo [INFO] Starting OpenMMO + ONETORIA UGP Bridge + Nginx ...
docker compose up -d --build
if errorlevel 1 (
  echo [ERROR] docker compose failed. Make sure Docker Desktop is running.
  pause
  exit /b 1
)

echo.
echo [OK] All services started!
docker compose ps
echo.
echo - UGP Bridge Health : http://localhost/ugp-bridge/health
echo - Game WebSocket    : ws://localhost/ws
echo - Game REST API     : http://localhost/game-api/
echo.
pause
