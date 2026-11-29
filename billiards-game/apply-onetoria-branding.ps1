# Generates ONETORIA 3D Billiards interior sponsor logos (replaces BestClub / BEST WINNER / Crown)
Add-Type -AssemblyName System.Drawing

$root = "G:\내 드라이브\project\onetoria"
$logoPath = Join-Path $root "logo\onetoria_logo_1795838569874.jpg"
$outDir = Join-Path $root "billiards-game\sponsors"
New-Item -ItemType Directory -Force $outDir | Out-Null

$logo = [System.Drawing.Image]::FromFile($logoPath)

function Save-WideBanner([string]$outFile, [int]$w, [int]$h, [string]$title, [string]$sub) {
  $bmp = New-Object System.Drawing.Bitmap($w, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  # Deep navy-gold luxury background
  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.Color]::FromArgb(255, 8, 16, 36),
    [System.Drawing.Color]::FromArgb(255, 20, 14, 48),
    0.0
  )
  $g.FillRectangle($bgBrush, $rect)

  # Top & bottom gold accent stripes
  $goldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 245, 197, 66))
  $g.FillRectangle($goldBrush, 0, 0, $w, 12)
  $g.FillRectangle($goldBrush, 0, $h - 12, $w, 12)

  # Left ONETORIA emblem
  $pad = [int]($h * 0.14)
  $imgSize = $h - ($pad * 2)
  $g.DrawImage($logo, $pad + 20, $pad, $imgSize, $imgSize)

  # Title & subtitle
  $tx = $pad + $imgSize + 52
  $titleFont = New-Object System.Drawing.Font("Segoe UI", 86, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $subFont   = New-Object System.Drawing.Font("Segoe UI", 30, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $cyanBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 229, 255))

  $g.DrawString($title, $titleFont, $goldBrush, $tx, [int]($h * 0.20))
  $g.DrawString($sub,   $subFont,   $cyanBrush, $tx + 4, [int]($h * 0.62))

  $bmp.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $bgBrush.Dispose(); $goldBrush.Dispose(); $cyanBrush.Dispose(); $titleFont.Dispose(); $subFont.Dispose()
}

# 1) Wall & rail wide banner 1 (replaces bestclub.png)
Save-WideBanner (Join-Path $outDir "bestclub.png") 1024 350 "ONETORIA" "PLAY · EARN · WITH ONE TOKEN"

# 2) Wall & rail wide banner 2 (replaces winner.png / BEST WINNER)
Save-WideBanner (Join-Path $outDir "winner.png") 1024 320 "ONETORIA DAO" "3D BILLIARDS CHAMPIONSHIP"

# 3) Square emblem & floor decal (replaces crown.png)
$sq = New-Object System.Drawing.Bitmap(512, 512)
$gs = [System.Drawing.Graphics]::FromImage($sq)
$gs.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$gs.Clear([System.Drawing.Color]::Transparent)
$gs.DrawImage($logo, 16, 16, 480, 480)
$sq.Save((Join-Path $outDir "crown.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$gs.Dispose(); $sq.Dispose(); $logo.Dispose()

Write-Host "[OK] ONETORIA billiards interior logos generated in $outDir" -ForegroundColor Green
