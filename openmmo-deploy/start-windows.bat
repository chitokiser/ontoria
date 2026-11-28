@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   ONETORIA x OpenMMO — Windows Docker Launcher
echo ============================================================

where docker >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Docker Desktop이 설치되어 있지 않거나 실행 중이 아닙니다.
  pause
  exit /b 1
)

if not exist ".env" (
  echo [INFO] .env 파일이 없어 .env.example에서 복사합니다.
  copy ".env.example" ".env" >nul
  echo [ACTION] 방금 생성된 .env 파일을 열어 SUPABASE_SERVICE_ROLE_KEY 와 BRIDGE_SECRET 을 입력한 뒤 다시 실행해 주세요!
  notepad ".env"
  pause
  exit /b 0
)

if not exist "terrain" mkdir terrain
if not exist "certs" mkdir certs

echo [INFO] OpenMMO + ONETORIA UGP Bridge + Nginx 컨테이너를 시작합니다...
docker compose up -d --build
if errorlevel 1 (
  echo [ERROR] Docker Compose 실행 중 오류가 발생했습니다. Docker Desktop이 실행 중인지 확인해 주세요.
  pause
  exit /b 1
)

echo.
echo [OK] 모든 서비스가 시작되었습니다!
docker compose ps
echo.
echo - UGP Bridge 헬스 체크: http://localhost/ugp-bridge/health
echo - 게임 WebSocket 포트 : ws://localhost/ws (10006)
echo - 게임 REST API       : http://localhost/game-api/ (10007)
echo.
pause
