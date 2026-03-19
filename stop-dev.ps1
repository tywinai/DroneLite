$ErrorActionPreference = 'SilentlyContinue'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$stateDir = Join-Path $root '.run'

function Stop-ByPidFile([string]$name) {
  $pidFile = Join-Path $stateDir "$name.pid"
  if (-not (Test-Path $pidFile)) {
    Write-Host "[$name] 未找到 PID 文件，跳过"
    return
  }

  $pid = Get-Content $pidFile | Select-Object -First 1
  if (-not $pid) {
    Remove-Item $pidFile -Force
    Write-Host "[$name] PID 文件为空，已清理"
    return
  }

  $proc = Get-Process -Id $pid
  if ($proc) {
    Stop-Process -Id $pid -Force
    Write-Host "[$name] 已停止，PID=$pid"
  }
  else {
    Write-Host "[$name] 进程不存在，PID=$pid"
  }

  Remove-Item $pidFile -Force
}

Write-Host '=== DroneLite 停止服务 ==='
Stop-ByPidFile -name 'frontend'
Stop-ByPidFile -name 'backend'
Write-Host '✅ 处理完成'
