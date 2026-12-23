param(
  [Parameter(Mandatory = $true)][string] $AndroidSdk,
  [Parameter(Mandatory = $true)][ValidatePattern('^emulator-\d+$')][string] $Serial,
  [ValidateSet('GVPS001', 'SIS002', 'RAS003')][string] $SchoolCode,
  [switch] $AllowDevLauncher,
  [switch] $Login
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$artifacts = Join-Path $repo 'artifacts/qa/phase-15/android'
$adb = Join-Path (Resolve-Path -LiteralPath $AndroidSdk).Path 'platform-tools/adb.exe'
$builds = Get-Content -Raw -LiteralPath (Join-Path $artifacts 'build-result.json') | ConvertFrom-Json
$resultPath = Join-Path $artifacts 'emulator-results.json'
$results = if ($SchoolCode -and (Test-Path -LiteralPath $resultPath)) {
  @(Get-Content -Raw -LiteralPath $resultPath | ConvertFrom-Json | Where-Object code -ne $SchoolCode)
} else { @() }
$results = @($results | Where-Object { $_ })
if ($SchoolCode) { $builds = @($builds | Where-Object code -eq $SchoolCode) }
if (-not $builds) { throw 'No APK result is available for the selected schools.' }

function Invoke-Device {
  param([Parameter(Mandatory = $true)][string[]] $Arguments)
  $response = & $adb -s $Serial @Arguments 2>&1
  if ($LASTEXITCODE -ne 0) { throw ($response -join "`n") }
  return $response
}

function Get-Screen {
  $path = '/data/local/tmp/arclivo-phase15-ui.xml'
  Invoke-Device @('shell', 'uiautomator', 'dump', $path) | Out-Null
  return [xml]((Invoke-Device @('shell', 'cat', $path)) -join '')
}

function Invoke-Tap {
  param($Element)
  if (-not $Element -or $Element.bounds -notmatch '^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$') {
    throw 'The expected Android control is unavailable.'
  }
  $x = [int](([int]$Matches[1] + [int]$Matches[3]) / 2)
  $y = [int](([int]$Matches[2] + [int]$Matches[4]) / 2)
  Invoke-Device @('shell', 'input', 'tap', "$x", "$y") | Out-Null
}

function Enter-FixtureText {
  param([string] $Value)
  if ($Value -notmatch '^[A-Za-z0-9_@.!-]+$') { throw 'Invalid QA credential encoding.' }
  & $adb -s $Serial shell input text "'$Value'" 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Could not enter a fictional credential on the emulator.' }
}

if (((Invoke-Device @('shell', 'getprop', 'sys.boot_completed')) -join '').Trim() -ne '1') {
  throw 'The designated local emulator must finish booting before the acceptance run.'
}

foreach ($build in $builds) {
  try {
    if ($build.status -ne 'DEBUG_APK_VERIFIED') { throw 'This school has no verified QA APK.' }
    $package = $build.androidPackage
    if ($package -notmatch '^com\.arclivolabs\.school\.[a-z0-9]+$') { throw 'Invalid QA package identifier.' }
    $apk = Join-Path $artifacts ([IO.Path]::GetFileName($build.file))
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash -ne $build.sha256) {
      throw 'APK hash changed after build verification.'
    }
    if (-not ((Invoke-Device @('install', '-r', $apk)) -contains 'Success')) {
      throw 'Emulator did not confirm APK installation.'
    }
    if (-not ((Invoke-Device @('shell', 'pm', 'clear', $package)) -contains 'Success')) {
      throw 'Emulator did not confirm that the QA app data was cleared.'
    }
    Invoke-Device @('shell', 'pm', 'grant', $package, 'android.permission.POST_NOTIFICATIONS') | Out-Null
    $sdk = [int]((Invoke-Device @('shell', 'getprop', 'ro.build.version.sdk')) -join '')
    if ($sdk -ge 37) {
      # Android 17 protects the emulator host alias as a local network address.
      Invoke-Device @('shell', 'pm', 'grant', $package, 'android.permission.ACCESS_LOCAL_NETWORK') | Out-Null
    }
    $activity = Invoke-Device @('shell', 'cmd', 'package', 'resolve-activity', '--brief', $package) | Select-Object -Last 1
    if ($activity -notlike "$package/*") { throw 'Installed APK does not have a launchable activity.' }
    Invoke-Device @('shell', 'am', 'start', '-W', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-n', $activity) | Out-Null
    $deadline = [DateTime]::UtcNow.AddSeconds(75)
    $brandVisible = $false
    do {
      try { $screenState = Get-Screen } catch { $screenState = $null }
      if ($screenState) {
        $embedded = $screenState.SelectSingleNode('//node[@text="Load embedded bundle" or @content-desc="Load embedded bundle"]')
        if ($embedded) {
          if (-not $AllowDevLauncher) { throw 'The APK opened Expo Dev Launcher on first launch.' }
          Invoke-Tap $embedded
          Start-Sleep -Seconds 1
          continue
        }
        if ($screenState.SelectSingleNode('//node[@text="Go home"]') -and $screenState.SelectSingleNode('//node[@text="Fast Refresh"]')) {
          Invoke-Device @('shell', 'input', 'keyevent', '4') | Out-Null
          continue
        }
        $brandVisible = ($screenState.SelectNodes('//node[@class="android.widget.EditText"]').Count -eq 2) -and
          [bool]$screenState.SelectSingleNode("//node[contains(@text,'$($build.code)') or contains(@content-desc,'$($build.code)')]")
        if ($brandVisible) { break }
      }
      Start-Sleep -Seconds 1
    } while ([DateTime]::UtcNow -lt $deadline)
    if (-not $brandVisible) { throw 'Emulator did not reach the branded React Native sign-in screen.' }
    $screen = "/data/local/tmp/arclivo-phase15-$($build.code).png"
    Invoke-Device @('shell', 'screencap', '-p', $screen) | Out-Null
    $screenshot = "$($build.code)-emulator.png"
    Invoke-Device @('pull', $screen, (Join-Path $artifacts $screenshot)) | Out-Null
    $result = @{ code = $build.code; package = $package; status = 'INSTALLED_AND_BRANDED_SIGN_IN_VISIBLE'; screenshot = $screenshot; cleanAppData = $true; directLaunchRequired = -not $AllowDevLauncher }
    if ($Login) {
      $credentials = (& node "--env-file=$(Join-Path $repo '.env.test.mobile-accounts')" -e 'const key = `QA_${process.argv[1]}_SCHOOL_OWNER_`; process.stdout.write(JSON.stringify({ email: process.env[key + "EMAIL"], password: process.env[key + "PASSWORD"] }))' $build.code) | ConvertFrom-Json
      if ($LASTEXITCODE -ne 0 -or $credentials.email -notlike "*@$($build.code.ToLowerInvariant()).arclivo.invalid" -or -not $credentials.password) {
        throw 'Fictional Android owner credentials are unavailable.'
      }
      $inputs = $screenState.SelectNodes('//node[@class="android.widget.EditText"]')
      if ($inputs.Count -ne 2) { throw 'Expected the branded login form with two editable fields.' }
      Invoke-Tap $inputs.Item(0)
      Enter-FixtureText $credentials.email
      $entryScreen = Get-Screen
      $passwordInput = $entryScreen.SelectSingleNode('//node[@class="android.widget.EditText" and @password="true"]')
      Invoke-Tap $passwordInput
      Enter-FixtureText $credentials.password
      Invoke-Device @('shell', 'input', 'keyevent', '66') | Out-Null
      $deadline = [DateTime]::UtcNow.AddSeconds(55)
      $selectedOwnerWorkspace = $false
      do {
        try { $screenState = Get-Screen } catch { $screenState = $null }
        $dashboard = $screenState -and [bool]$screenState.SelectSingleNode('//node[contains(@text,"Executive Overview") or contains(@content-desc,"Executive Overview")]')
        if ($dashboard) { break }
        if ($screenState -and -not $selectedOwnerWorkspace -and
            $screenState.SelectSingleNode('//node[@text="Workspaces & Context"]')) {
          $admin = $screenState.SelectSingleNode('//node[@clickable="true" and contains(@content-desc,"School Admin")] | //node[@text="School Admin"]')
          if ($admin) { Invoke-Tap $admin; $selectedOwnerWorkspace = $true }
        }
        Start-Sleep -Seconds 1
      } while ([DateTime]::UtcNow -lt $deadline)
      if (-not $dashboard) { throw 'Owner dashboard did not appear after fictional sign-in.' }
      Invoke-Device @('shell', 'screencap', '-p', $screen) | Out-Null
      $result.dashboardScreenshot = "$($build.code)-android-owner.png"
      Invoke-Device @('pull', $screen, (Join-Path $artifacts $result.dashboardScreenshot)) | Out-Null
      $result.status = 'INSTALLED_AND_OWNER_DASHBOARD_VERIFIED'
    }
    $result.sha256 = $build.sha256
    $results += $result
    Write-Host "$($build.code): $($result.status)"
  } catch {
    $results += @{ code = $build.code; status = 'FAILED'; detail = $_.Exception.Message }
    Write-Host "$($build.code): $($_.Exception.Message)"
  }
  ConvertTo-Json -InputObject @($results) -Depth 4 | Set-Content -LiteralPath $resultPath
}

if ($results | Where-Object { $_.status -eq 'FAILED' }) { exit 1 }
