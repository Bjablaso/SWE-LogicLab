# Campus Connect (Logic Lab) - Windows install script.
# Usage, from the repository root in PowerShell:
#   powershell -ExecutionPolicy Bypass -File setup.ps1
# Safe to run again. It never touches Supabase or any .env file.
$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
$Backend = Join-Path $Root "backend"
$App = Join-Path $Root "freontend\ConnectU"

Write-Host "`n==> Checking tools"
if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw "Python 3.10 or newer is required (https://www.python.org/downloads/)." }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js LTS is required (https://nodejs.org/)." }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw "npm is required (it comes with Node.js)." }
py -3 --version
node -v

Write-Host "`n==> Backend: virtual environment and Python packages"
$Venv = Join-Path $Backend ".venv"
if (-not (Test-Path $Venv)) { py -3 -m venv $Venv }
$Py = Join-Path $Venv "Scripts\python.exe"
& $Py -m pip install --upgrade pip | Out-Null
# uvloop does not install on Windows and the app does not need it
$WinReq = Join-Path $Backend "requirements-windows.txt"
Get-Content (Join-Path $Backend "requirements.txt"), (Join-Path $Backend "requirements-dev.txt") |
    Where-Object { $_ -notmatch '^uvloop' } | Set-Content $WinReq
& $Py -m pip install -r $WinReq
if ($LASTEXITCODE -ne 0) { throw "pip install failed." }

Write-Host "`n==> App: npm packages"
Push-Location $App
npm.cmd install
Pop-Location

Write-Host "`n==> Test database (Docker, port 5433)"
$dockerOk = $false
if (Get-Command docker -ErrorAction SilentlyContinue) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) { $dockerOk = $true }
}
if ($dockerOk) {
    $names = docker ps -a --format "{{.Names}}"
    if ($names -contains "cc-test-db") {
        docker start cc-test-db | Out-Null
    } else {
        docker run -d --name cc-test-db -p 5433:5432 -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=campus_connect_test postgres:16 | Out-Null
    }
    Write-Host "cc-test-db is running."
} else {
    Write-Host "Docker is not running, so the test database was skipped."
    Write-Host "Start Docker Desktop and run this script again to run the tests."
}

Write-Host "NOTE: put the real values in backend\.env and freontend\ConnectU\.env before starting (see ReadMe.md, step 3)."
Write-Host @"

Done. Next steps:
  Backend:  cd backend; .venv\Scripts\activate; uvicorn app.main:app --reload --host 0.0.0.0
            API docs: http://localhost:8000/docs
  App:      cd freontend\ConnectU; npx expo start      (w = web browser, QR code = Expo Go)
  Tests:    cd backend; .venv\Scripts\activate; pytest -v
            cd freontend\ConnectU; `$env:EXPO_PUBLIC_API_URL="http://localhost:8000"; npx jest --watchAll=false
"@
