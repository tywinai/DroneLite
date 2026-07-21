$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
& node (Join-Path $root 'scripts/dev.mjs') status @args
exit $LASTEXITCODE
