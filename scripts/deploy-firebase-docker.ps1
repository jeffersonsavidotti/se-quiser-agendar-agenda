# Deploy Firebase (Hosting + Firestore) em Linux via Docker — contorna EPERM de symlink no Windows.
# Pré-requisitos: Docker Desktop rodando; token CI: https://firebase.google.com/docs/cli#cli-ci-systems
#   firebase login:ci
#   $env:FIREBASE_TOKEN = "<token>"

$ErrorActionPreference = "Stop"

if (-not $env:FIREBASE_TOKEN) {
  Write-Error "Defina FIREBASE_TOKEN no ambiente (saida de: firebase login:ci). Veja scripts/deploy-firebase-docker.ps1"
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "Docker nao encontrado no PATH. Instale o Docker Desktop."
}

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $projectRoot

$imageTag = "sqa-firebase-deploy:local"
Write-Host "Building image $imageTag ..."
docker build -f Dockerfile.firebase -t $imageTag .

$envLocal = Join-Path $projectRoot ".env.local"
$runArgs = @(
  "run", "--rm",
  "-e", "FIREBASE_TOKEN=$($env:FIREBASE_TOKEN)",
  "-e", "CI=true"
)
if (Test-Path $envLocal) {
  $winPath = (Resolve-Path $envLocal).Path
  Write-Host "Montando .env.local no container (somente leitura)."
  $runArgs += "-v", "${winPath}:/app/.env.local:ro"
}

$runArgs += $imageTag

Write-Host "Executando firebase deploy no container..."
docker @runArgs
