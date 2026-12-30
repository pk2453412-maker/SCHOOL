param(
  [ValidateSet("smoke", "load", "stress", "spike", "endurance")][string]$Profile = "smoke",
  [ValidateRange(5, 200)][int]$Vus = 5,
  [string]$Duration = "30s"
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location -LiteralPath $repoRoot

function Read-EnvFile([string]$Path) {
  $values = @{}
  foreach ($line in Get-Content -LiteralPath $Path) {
    if ($line -match '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
      $value = $matches[2].Trim()
      if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
        $value = $value.Substring(1, $value.Length - 2)
      }
      $values[$matches[1]] = $value
    }
  }
  return $values
}

function Has-PassingRun([string]$Name, [int]$PreviousVus) {
  $pattern = "k6-$Name-$PreviousVus-*-run.json"
  $files = Get-ChildItem -LiteralPath $outputRoot -Filter $pattern -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTimeUtc -Descending
  foreach ($file in $files) {
    try {
      if ((Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json).exitCode -eq 0) { return $true }
    } catch {}
  }
  return $false
}

$qa = Read-EnvFile (Join-Path $repoRoot ".env.test.local")
$mobile = Read-EnvFile (Join-Path $repoRoot ".env.test.mobile-accounts")
$platform = Read-EnvFile (Join-Path $repoRoot ".env.test.platform-accounts")
$manifestPath = Join-Path $repoRoot "artifacts/qa/environment-isolation.json"
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($qa.QA_ENVIRONMENT -ne "isolated-test" -or $qa.QA_DATABASE_NAME -ne "arclivo_qa") {
  throw "QA environment is not explicitly marked isolated-test/arclivo_qa."
}
if ($qa.QA_APP_ORIGIN -ne "http://127.0.0.1:3001" -or $manifest.status -ne "PASS" -or $manifest.databaseName -ne "arclivo_qa") {
  throw "QA target/isolation manifest did not match the local isolated test environment."
}

$nodeCode = "process.env.ARCLIVO_QA_ENABLED='true'; process.env.DATABASE_URL=process.env.QA_DATABASE_URL; process.env.ARCLIVO_QA_DATABASE_URL=process.env.QA_DATABASE_URL; process.env.REDIS_URL=process.env.QA_REDIS_URL; process.env.QA_BASE_URL=process.env.QA_APP_ORIGIN; process.env.STORAGE_ROOT=process.env.QA_STORAGE_ROOT; await import('./packages/database/scripts/verify-qa-isolation.mjs')"
& node --env-file-if-exists=.env.test.local --input-type=module -e $nodeCode
if ($LASTEXITCODE -ne 0) { throw "Read-only QA isolation verification failed; refusing to run k6." }

$outputRoot = "C:\Users\i-Windows\Documents\Codex\2026-12-29\playwright-install\outputs\k6-runs"
New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null
switch ($Profile) {
  "smoke" { if ($Vus -ne 5 -or $Duration -ne "30s") { throw "Smoke stage is fixed at 5 VUs for 30s." } }
  "load" {
    if ($Vus -notin @(5, 10, 20) -or $Duration -ne "1m") { throw "Load stages are 5, 10, or 20 VUs for 1m." }
    $previous = if ($Vus -eq 5) { "smoke" } else { "load" }
    $previousVus = if ($Vus -eq 5) { 5 } else { $Vus / 2 }
    if (-not (Has-PassingRun $previous $previousVus)) { throw "The prior load stage must pass before increasing VUs." }
  }
  "stress" {
    if ($Vus -ne 30 -or $Duration -ne "1m" -or -not (Has-PassingRun "load" 20)) {
      throw "Stress stage requires a passing 20-VU load run and is fixed at 30 VUs for 1m."
    }
  }
  "spike" {
    if ($Vus -ne 40 -or -not (Has-PassingRun "stress" 30)) {
      throw "Spike stage requires a passing 30-VU stress run; it ramps 5 to 40 VUs."
    }
  }
  "endurance" {
    if ($Vus -ne 5 -or $Duration -ne "10m" -or -not (Has-PassingRun "load" 5)) {
      throw "Endurance stage requires a passing 5-VU load run and is fixed at 5 VUs for 10m."
    }
  }
}

$schoolRoles = @(
  @{ key = "SCHOOL_OWNER"; prefix = "SCHOOL_OWNER"; dash = "admin" },
  @{ key = "SCHOOL_ADMIN"; prefix = "SCHOOL_ADMIN"; dash = "admin" },
  @{ key = "BRANCH_ADMIN"; prefix = "BRANCH_ADMIN"; dash = "admin" },
  @{ key = "PRINCIPAL"; prefix = "PRINCIPAL"; dash = "principal" },
  @{ key = "VICE_PRINCIPAL"; prefix = "VICE_PRINCIPAL"; dash = "vice-principal" },
  @{ key = "ACADEMIC_COORDINATOR"; prefix = "ACADEMIC_COORDINATOR"; dash = "academic-coordinator" },
  @{ key = "EXAMINATION_CONTROLLER"; prefix = "EXAMINATION_CONTROLLER"; dash = "principal" },
  @{ key = "TEACHER"; prefix = "TEACHER"; dash = "teacher" },
  @{ key = "CLASS_TEACHER"; prefix = "TEACHER"; dash = "teacher" },
  @{ key = "ACCOUNTANT"; prefix = "ACCOUNTANT"; dash = "admin" },
  @{ key = "HR_MANAGER"; prefix = "HR"; dash = "admin" },
  @{ key = "RECEPTIONIST"; prefix = "RECEPTIONIST"; dash = "receptionist" },
  @{ key = "ADMISSION_MANAGER"; prefix = "ADMISSION_MANAGER"; dash = "admin" },
  @{ key = "LIBRARIAN"; prefix = "LIBRARIAN"; dash = "employee" },
  @{ key = "TRANSPORT_MANAGER"; prefix = "TRANSPORT_MANAGER"; dash = "transport-manager" },
  @{ key = "TRANSPORT_DRIVER"; prefix = "TRANSPORT_DRIVER"; dash = "employee" },
  @{ key = "BUS_ATTENDANT"; prefix = "BUS_ATTENDANT"; dash = "employee" },
  @{ key = "HOSTEL_WARDEN"; prefix = "HOSTEL_WARDEN"; dash = "employee" },
  @{ key = "INVENTORY_MANAGER"; prefix = "INVENTORY_MANAGER"; dash = "employee" },
  @{ key = "INVENTORY_CLERK"; prefix = "INVENTORY_CLERK"; dash = "employee" },
  @{ key = "PROCUREMENT_MANAGER"; prefix = "PROCUREMENT_MANAGER"; dash = "employee" },
  @{ key = "ASSET_MANAGER"; prefix = "ASSET_MANAGER"; dash = "employee" },
  @{ key = "FRONT_OFFICE_STAFF"; prefix = "EMPLOYEE"; dash = "employee" },
  @{ key = "WEBSITE_MANAGER"; prefix = "WEBSITE_MANAGER"; dash = "admin" },
  @{ key = "STUDENT"; prefix = "STUDENT"; dash = "student" },
  @{ key = "PARENT"; prefix = "PARENT"; dash = "parent" }
)

$fixtures = [System.Collections.Generic.List[object]]::new()
$platformRoles = @(
  @{ key = "SUPER_ADMIN+PLATFORM_ADMIN"; prefix = "PLATFORM_SUPER_ADMIN_DEMO"; path = "/admin" }
)
foreach ($role in $platformRoles) {
  $email = $platform["$($role.prefix)_EMAIL"]
  $password = $platform["$($role.prefix)_PASSWORD"]
  if (-not $email -or -not $password -or $email -notmatch '@arclivo\.invalid$') {
    throw "Missing fictional isolated QA credential for role $($role.key)."
  }
  $fixtures.Add(@{ key = $role.key; context = "platform"; identifier = $email; password = $password; dashboardPath = $role.path })
}
foreach ($role in $schoolRoles) {
  $prefix = "QA_GVPS001_$($role.prefix)"
  $email = $mobile["${prefix}_EMAIL"]
  $password = $mobile["${prefix}_PASSWORD"]
  $schoolCode = $mobile["${prefix}_CODE"]
  if (-not $email -or -not $password -or $schoolCode -ne "GVPS001" -or $email -notmatch '@gvps001\.arclivo\.invalid$') {
    throw "Missing fictional isolated QA credential for role $($role.key)."
  }
  $fixtures.Add(@{ key = $role.key; context = "school"; identifier = $email; password = $password; schoolCode = $schoolCode; dashboardPath = $role.dash })
}

$totpCode = (& node (Join-Path $repoRoot "scripts/k6/generate-totp.mjs"))
if ($LASTEXITCODE -ne 0 -or $totpCode -notmatch '^\d{6}$') { throw "Could not generate the isolated QA Super Admin TOTP." }
$k6Path = Join-Path $env:ProgramFiles "k6\k6.exe"
if (-not (Test-Path -LiteralPath $k6Path)) { throw "k6 was not found in its winget installation directory." }

$runId = "k6-$Profile-$Vus-$((Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss'))"
$summaryPath = Join-Path $outputRoot "$runId-summary.json"
$systemCsv = Join-Path $outputRoot "$runId-system.csv"
$dbJsonl = Join-Path $outputRoot "$runId-postgres.jsonl"
$dbLog = Join-Path $outputRoot "$runId-postgres-monitor.log"
$dbError = Join-Path $outputRoot "$runId-postgres-monitor-error.log"
$metadataPath = Join-Path $outputRoot "$runId-run.json"

$powershellExe = (Get-Command powershell.exe -ErrorAction SilentlyContinue).Source
if (-not $powershellExe) {
  $powershellExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
}
if (-not (Test-Path -LiteralPath $powershellExe)) { throw "Could not locate a PowerShell executable for the resource monitor." }
$monitor = Start-Process -FilePath $powershellExe -WindowStyle Hidden -PassThru -WorkingDirectory $repoRoot -ArgumentList @(
  "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File",
  (Join-Path $PSScriptRoot "monitor-qa.ps1"), "-CsvPath", $systemCsv, "-RepoRoot", $repoRoot
)
$nodeExe = (Get-Command node).Source
$dbMonitor = Start-Process -FilePath $nodeExe -WindowStyle Hidden -PassThru -WorkingDirectory $repoRoot -RedirectStandardOutput $dbLog -RedirectStandardError $dbError -ArgumentList @(
  "--env-file-if-exists=.env.test.local", "scripts/k6/db-monitor.mjs", $dbJsonl
)

$env:K6_BASE_URL = $qa.QA_APP_ORIGIN
$env:K6_PROFILE = $Profile
$env:K6_VUS = [string]$Vus
$env:K6_DURATION = $Duration
$env:K6_REPORT_FILE = $summaryPath
$env:K6_ROLE_FIXTURES = ConvertTo-Json -InputObject @($fixtures) -Compress -Depth 5
$env:K6_TOTP_CODE = $totpCode.Trim()

$started = (Get-Date).ToUniversalTime()
Write-Output "Starting guarded QA k6 profile '$Profile': $Vus VUs for $Duration; seeded fixture identities=$($fixtures.Count)."
Write-Output "Unseeded platform demo profiles excluded: separate PLATFORM_ADMIN, SALES_EXECUTIVE, SUPPORT_EXECUTIVE, BILLING_MANAGER, WEBSITE_DESIGNER accounts."
Write-Output "Target: http://127.0.0.1:3001; DB: arclivo_qa (isolated QA verification passed)."
$exitCode = 1
try {
  Start-Sleep -Seconds 2
  & $k6Path run (Join-Path $PSScriptRoot "qa-performance.js")
  $exitCode = $LASTEXITCODE
} finally {
  foreach ($process in @($monitor, $dbMonitor)) {
    if ($process -and -not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
  }
  Remove-Item Env:\K6_ROLE_FIXTURES, Env:\K6_TOTP_CODE -ErrorAction SilentlyContinue
  $metadata = [pscustomobject]@{
    runId = $runId
    profile = $Profile
    vus = $Vus
    duration = if ($Profile -eq "spike") { "15s at 5, 5s ramp to 40, 30s at 40, 10s ramp down" } else { $Duration }
    seededFixtureIdentities = $fixtures.Count
    unseededPlatformRoleProfiles = @("PLATFORM_ADMIN separate account", "SALES_EXECUTIVE", "SUPPORT_EXECUTIVE", "BILLING_MANAGER", "WEBSITE_DESIGNER")
    startedAtUtc = $started.ToString("o")
    finishedAtUtc = (Get-Date).ToUniversalTime().ToString("o")
    exitCode = $exitCode
    target = $qa.QA_APP_ORIGIN
    database = $qa.QA_DATABASE_NAME
    summaryFile = $summaryPath
    systemMetricsFile = $systemCsv
    postgresMetricsFile = $dbJsonl
  }
  $metadata | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $metadataPath
}
Write-Output "Artifacts: $runId (summary, system CPU/RAM, PostgreSQL utilization)."
if ($exitCode -ne 0) { exit $exitCode }
