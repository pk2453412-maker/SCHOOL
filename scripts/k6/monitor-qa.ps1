param(
  [Parameter(Mandatory = $true)][string]$CsvPath,
  [Parameter(Mandatory = $true)][string]$RepoRoot
)

$ErrorActionPreference = "SilentlyContinue"
$postgresName = "arclivo-qa-qa-postgres-1"
$redisName = "arclivo-qa-qa-redis-1"

while ($true) {
  $timestamp = (Get-Date).ToUniversalTime().ToString("o")
  $serverPid = Get-NetTCPConnection -State Listen -LocalPort 3001 | Select-Object -First 1 -ExpandProperty OwningProcess
  $serverProcess = if ($serverPid) { Get-Process -Id $serverPid } else { $null }
  $stats = @(& docker stats --no-stream --format "{{json .}}" $postgresName $redisName)
  foreach ($line in $stats) {
    if (-not $line) { continue }
    $stat = $line | ConvertFrom-Json
    $row = [pscustomobject]@{
      timestamp_utc = $timestamp
      service = $stat.Name
      cpu_percent = $stat.CPUPerc
      memory_usage = $stat.MemUsage
      memory_percent = $stat.MemPerc
      net_io = $stat.NetIO
      block_io = $stat.BlockIO
      web_process_cpu_seconds = if ($serverProcess) { [math]::Round($serverProcess.CPU, 3) } else { $null }
      web_process_working_set_mb = if ($serverProcess) { [math]::Round($serverProcess.WorkingSet64 / 1MB, 1) } else { $null }
    }
    if (Test-Path -LiteralPath $CsvPath) {
      $row | Export-Csv -LiteralPath $CsvPath -NoTypeInformation -Append
    } else {
      $row | Export-Csv -LiteralPath $CsvPath -NoTypeInformation
    }
  }
  Start-Sleep -Seconds 2
}
