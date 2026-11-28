# Chay Node-RED cho do an tu mat nhom 2 (Windows PowerShell)
# Dung:  cd <thu-muc>\source\node-red
#        powershell -ExecutionPolicy Bypass -File .\start-nodered.ps1
# Token khong duoc ghi trong file nay. Neu chua dat bien moi truong, script se hoi.

$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

if (-not $env:TELEGRAM_BOT_TOKEN) {
    $sec = Read-Host "Nhap TELEGRAM_BOT_TOKEN (Enter de bo qua, Telegram se tat)" -AsSecureString
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    if ($plain) { $env:TELEGRAM_BOT_TOKEN = $plain }
}
if (-not $env:TELEGRAM_CHAT_ID) {
    $cid = Read-Host "Nhap TELEGRAM_CHAT_ID (Enter de bo qua)"
    if ($cid) { $env:TELEGRAM_CHAT_ID = $cid }
}

$userDir = Join-Path $PSScriptRoot ".node-red"
if (-not (Test-Path $userDir)) {
    New-Item -ItemType Directory -Path $userDir | Out-Null
}
if (-not (Test-Path (Join-Path $userDir "node_modules"))) {
    Write-Host "Cai node sqlite va dashboard vao $userDir ..."
    Push-Location $userDir
    if (Test-Path (Join-Path $PSScriptRoot "package.json")) {
        Copy-Item (Join-Path $PSScriptRoot "package.json") -Destination $userDir -Force
    }
    npm install --no-fund --no-audit
    Pop-Location
}

Write-Host "Thu muc: $PSScriptRoot"
Write-Host "Editor:  http://127.0.0.1:1880/"
Write-Host "Dashboard: http://127.0.0.1:1880/dashboard/tumat"
node-red -u $userDir
