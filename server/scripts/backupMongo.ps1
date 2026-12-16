param(
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\..\backups')
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($env:MONGO_URI)) {
  throw 'Definí MONGO_URI antes de generar el backup.'
}

$mongodump = Get-Command mongodump -ErrorAction SilentlyContinue
if (-not $mongodump) {
  throw 'No se encontró mongodump. Instalá MongoDB Database Tools y agregalo al PATH.'
}

$resolvedOutputDirectory = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Path $resolvedOutputDirectory -Force | Out-Null
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$archivePath = Join-Path $resolvedOutputDirectory "invitaciones-$timestamp.archive.gz"

& $mongodump.Source --uri $env:MONGO_URI --archive=$archivePath --gzip
if ($LASTEXITCODE -ne 0) {
  throw "mongodump terminó con código $LASTEXITCODE."
}

Write-Output "Backup creado: $archivePath"
