# ONETORIA — Sync Jumper Game Assets + Restart OpenMMO Worker + Deploy to Netlify (via GitHub)
$ErrorActionPreference = "Continue"

$SRC = "C:\Users\Asus\Desktop\project\jumper\jumper_v10\assets"
$DST = "G:\내 드라이브\project\onetoria\assets"

Write-Host "[1/4] Copying Bank Panic Phaser 3 sprites & audio..." -ForegroundColor Cyan
robocopy "$SRC\games\bank-panic" "$DST\games\bank-panic" /E /NFL /NDL /NJH /NJS

Write-Host "[2/4] Copying shared RPG item, monster, troll, villager & knight sprites..." -ForegroundColor Cyan
foreach ($dir in @("item", "monsters", "troll", "villager", "knight")) {
  robocopy "$SRC\images\$dir" "$DST\images\$dir" /E /NFL /NDL /NJH /NJS
}

Write-Host "[3/4] Restarting OpenMMO 2-way sync worker..." -ForegroundColor Cyan
docker restart openmmo-onetoria-sync

Write-Host "[4/4] Committing and pushing to GitHub (Netlify auto-deploy)..." -ForegroundColor Green
Set-Location "G:\내 드라이브\project\onetoria"
git add -A
git commit -m "feat(games): apply full jumper assets (Bank Panic Phaser 3, Relay sprites, Memory RPG items, Suika Matter.js, Worldmap 500m & 2-way OpenMMO sync)"
git push

Write-Host "DONE! Netlify will finish deploying in ~30 seconds." -ForegroundColor Yellow
