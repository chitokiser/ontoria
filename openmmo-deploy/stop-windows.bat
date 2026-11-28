@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo [INFO] ONETORIA x OpenMMO 서버를 종료합니다...
docker compose down
echo [OK] 종료 완료.
pause
