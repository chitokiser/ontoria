@echo off
cd /d "%~dp0"

echo [INFO] Stopping ONETORIA x OpenMMO services ...
docker compose down
echo [OK] Stopped.
pause
