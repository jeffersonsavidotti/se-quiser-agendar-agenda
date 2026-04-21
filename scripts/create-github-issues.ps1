<#
.SYNOPSIS
  Cria labels e issues no GitHub a partir de scripts/issues.json

.DESCRIPTION
  Requer GitHub CLI (gh) instalado e autenticado: gh auth login
  Repositório atual: deve estar em um clone com remote origin no GitHub.

.PARAMETER DryRun
  Apenas lista os títulos sem criar issues.

.EXAMPLE
  .\scripts\create-github-issues.ps1
  .\scripts\create-github-issues.ps1 -DryRun
#>
param(
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

if (-not $DryRun -and -not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Error 'Instale o GitHub CLI: https://cli.github.com e execute: gh auth login'
}

$jsonPath = Join-Path $PSScriptRoot 'issues.json'
if (-not (Test-Path $jsonPath)) {
  Write-Error "Arquivo não encontrado: $jsonPath"
}

$issues = Get-Content $jsonPath -Raw -Encoding UTF8 | ConvertFrom-Json

$labelColors = [ordered]@{
  'epic/foundation' = '0052CC'
  'epic/auth'       = '1D76DB'
  'epic/billing'    = 'B60205'
  'epic/tenant'     = '5319E7'
  'epic/agenda'     = '0E8A16'
  'epic/clients'    = 'FBCA04'
  'epic/finance'    = 'D93F0B'
  'epic/pwa'        = 'C2E0C6'
  'epic/admin'      = '000000'
  'epic/security'   = 'EE0701'
  'epic/ops'        = 'FEF2C0'
  'priority/P0'     = 'B60205'
  'priority/P1'     = 'FBCA04'
  'priority/P2'     = 'C5DEF5'
  'type/feature'    = 'A2EEEF'
  'type/chore'      = 'FEF2C0'
  'type/docs'       = '0075CA'
}

if (-not $DryRun) {
  foreach ($key in @($labelColors.Keys)) {
    & gh label create $key --color $labelColors[$key] 2>$null
  }
}

foreach ($issue in $issues) {
  $body = @"
## Resumo

$($issue.summary)

## Referência

Critérios completos, milestones e dependências: veja docs/BACKLOG-ISSUES.md (Issue #$($issue.number)).
"@

  if ($DryRun) {
    Write-Host "[dry-run] #$($issue.number) $($issue.title)"
    continue
  }

  $ghArgs = @(
    'issue', 'create',
    '--title', $issue.title,
    '--body', $body
  )
  foreach ($l in $issue.labels) {
    $ghArgs += '--label'
    $ghArgs += $l
  }
  & gh @ghArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "Falha ao criar issue #$($issue.number)"
  }
  Start-Sleep -Milliseconds 350
}

Write-Host ""
Write-Host "Processadas: $($issues.Count) entradas em issues.json"
if (-not $DryRun) {
  Write-Host "Abra as issues em: (gh issue list)"
}
