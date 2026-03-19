$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'
$stateDir = Join-Path $root '.run'

New-Item -ItemType Directory -Force -Path $stateDir | Out-Null

function Ensure-NodeModules([string]$dir, [string]$name) {
  $nodeModules = Join-Path $dir 'node_modules'
  if (-not (Test-Path $nodeModules)) {
    Write-Host "[$name] 未检测到 node_modules，正在执行 npm install ..."
    Push-Location $dir
    try {
      npm install
    }
    finally {
      Pop-Location
    }
  }
}

function Start-DevProcess([string]$name, [string]$workDir, [string]$outLog, [string]$errLog) {
  $cmd = "cd /d `"$workDir`" && npm run dev 1>>`"$outLog`" 2>>`"$errLog`""
  $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', $cmd -PassThru -WindowStyle Hidden
  Set-Content -Path (Join-Path $stateDir "$name.pid") -Value $proc.Id
  Write-Host "[$name] 已启动，PID=$($proc.Id)"
}

function Wait-Url([string]$name, [string]$url, [int]$timeoutSec = 60) {
  $deadline = (Get-Date).AddSeconds($timeoutSec)
  while ((Get-Date) -lt $deadline) {
    try {
      $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
      if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
        Write-Host "[$name] 就绪: $url (HTTP $($resp.StatusCode))"
        return
      }
    }
    catch {
      Start-Sleep -Milliseconds 700
    }
  }

  throw "[$name] 启动超时: $url"
}

$backendOut = Join-Path $root 'backend-dev.out.log'
$backendErr = Join-Path $root 'backend-dev.err.log'
$frontendOut = Join-Path $root 'frontend-dev.out.log'
$frontendErr = Join-Path $root 'frontend-dev.err.log'

Write-Host '=== DroneLite 一键启动 ==='
Ensure-NodeModules -dir $backendDir -name 'backend'
Ensure-NodeModules -dir $frontendDir -name 'frontend'

Start-DevProcess -name 'backend' -workDir $backendDir -outLog $backendOut -errLog $backendErr
Start-DevProcess -name 'frontend' -workDir $frontendDir -outLog $frontendOut -errLog $frontendErr

Wait-Url -name 'backend' -url 'http://localhost:3001/health' -timeoutSec 90
Wait-Url -name 'frontend' -url 'http://localhost:5173' -timeoutSec 90

Write-Host ''
Write-Host '✅ 启动完成'
Write-Host '前端: http://localhost:5173'
Write-Host '后端: http://localhost:3001/health'
Write-Host ''
Write-Host '日志文件:'
Write-Host "- $backendOut"
Write-Host "- $backendErr"
Write-Host "- $frontendOut"
Write-Host "- $frontendErr"
Write-Host ''
Write-Host '停止服务: .\stop-dev.ps1'
