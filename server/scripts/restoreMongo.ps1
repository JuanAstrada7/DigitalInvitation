param(
  [Parameter(Mandatory = $true)]
  [string]$ArchivePath,
  [switch]$DropExisting
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($env:MONGO_URI)) {
  throw 'Definí MONGO_URI para la base aislada que recibirá la restauración.'
}

$mongorestore = Get-Command mongorestore -ErrorAction SilentlyContinue
if (-not $mongorestore) {
  throw 'No se encontró mongorestore. Instalá MongoDB Database Tools y agregalo al PATH.'
}

$resolvedArchivePath = (Resolve-Path -LiteralPath $ArchivePath).Path
$restoreArguments = @(
  '--uri', $env:MONGO_URI,
  "--archive=$resolvedArchivePath",
  '--gzip'
)

if ($DropExisting) {
  if ($env:ALLOW_MONGO_RESTORE -ne 'YES') {
    throw 'Para reemplazar colecciones existentes, definí ALLOW_MONGO_RESTORE=YES y usá -DropExisting.'
  }
  $restoreArguments += '--drop'
}

& $mongorestore.Source @restoreArguments
if ($LASTEXITCODE -ne 0) {
  throw "mongorestore terminó con código $LASTEXITCODE."
}

Write-Output 'Restauración completada.'
