# Start HRMS local development (backend + frontend)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "HRMS local development" -ForegroundColor Cyan
Write-Host "Root: $Root"

if (-not (Test-Path "$Root\backend\.env")) {
    Copy-Item "$Root\backend\.env.development.example" "$Root\backend\.env"
    Write-Host "Created backend/.env from .env.development.example"
}

if (-not (Test-Path "$Root\frontend\.env")) {
    Copy-Item "$Root\frontend\.env.example" "$Root\frontend\.env"
    Write-Host "Created frontend/.env from .env.example"
}

Write-Host "`nApplying migrations..." -ForegroundColor Yellow
Push-Location "$Root\backend"
python manage.py migrate --noinput
Pop-Location

Write-Host "`nStarting backend on http://127.0.0.1:8000" -ForegroundColor Green
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Root\backend'; python manage.py runserver 127.0.0.1:8000"
)

Start-Sleep -Seconds 2

Write-Host "Starting frontend on http://localhost:5173" -ForegroundColor Green
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Root\frontend'; npm run dev"
)

Write-Host "`nOpen http://localhost:5173 in your browser." -ForegroundColor Cyan
Write-Host "API: http://127.0.0.1:8000/api"
Write-Host "Use your local DB users (e.g. ammar / hr / employee accounts)."
