param(
  [int]$Port = 5173,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectRoot

# Locate Node.js (system PATH or bundled Antigravity portable Node 22)
$PortableNodeDir = "C:\Users\dibya\.gemini\antigravity\scratch\aegis\.tools\node-v22.12.0-win-x64"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  if (Test-Path "$PortableNodeDir\node.exe") {
    $env:Path = "$PortableNodeDir;" + $env:Path
  } else {
    Write-Error "Node.js was not found on PATH or at $PortableNodeDir. Please install Node.js 20+."
    exit 1
  }
}

if (-not (Test-Path "$ProjectRoot\node_modules")) {
  Write-Host "Installing dependencies..." -ForegroundColor Cyan
  & npm install
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$Url = "http://localhost:$Port"
Write-Host ""
Write-Host "  CAMPUSCASH | HIT HALDIA" -ForegroundColor Green
Write-Host "  Starting server at $Url ..." -ForegroundColor Gray
Write-Host "  Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

if (-not $NoBrowser) {
  Start-Job -ScriptBlock {
    param($TargetUrl, $TargetPort)
    for ($i = 0; $i -lt 40; $i++) {
      try {
        $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$TargetPort" -UseBasicParsing -TimeoutSec 2
        if ($resp.StatusCode -eq 200) {
          Start-Process $TargetUrl
          break
        }
      } catch {
        Start-Sleep -Milliseconds 300
      }
    }
  } -ArgumentList $Url, $Port | Out-Null
}

& node "$ProjectRoot\node_modules\vite\bin\vite.js" --host 127.0.0.1 --port $Port
