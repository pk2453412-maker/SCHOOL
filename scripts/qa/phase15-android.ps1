param(
  [Parameter(Mandatory = $true)][string] $AndroidSdk,
  [Parameter(Mandatory = $true)][string] $Java17,
  [Parameter(Mandatory = $true)][string] $QaStorageRoot,
  [string] $GradleHome = (Join-Path $env:USERPROFILE '.gradle'),
  [switch] $ConfigOnly,
  [switch] $UseNativeTemplate,
  [ValidateSet('GVPS001', 'SIS002', 'RAS003')][string[]] $SchoolCode,
  [switch] $ReuseBuildProject
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$source = Join-Path $repo 'apps/mobile'
$evidence = Join-Path $repo 'artifacts/qa/phase-15'
$storage = (Resolve-Path $QaStorageRoot).Path
$qaRoot = (Resolve-Path (Join-Path $repo 'storage/qa')).Path
if (-not $storage.StartsWith($qaRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Use the isolated storage/qa child directory used by the white-label run.'
}

$identityReport = Join-Path $evidence 'onboarding/school-identities.json'
if (-not (Test-Path -LiteralPath $identityReport)) {
  $identityReport = Join-Path $evidence 'onboarding/results.json'
}
$onboarded = Get-Content -Raw $identityReport | ConvertFrom-Json
$qaCodes = if ($SchoolCode) { @($SchoolCode) } else { @('GVPS001', 'SIS002', 'RAS003') }
$expo = Join-Path $source 'node_modules/expo/bin/cli'
$destination = New-Item -ItemType Directory -Force (Join-Path $evidence 'android')
$env:ANDROID_HOME = (Resolve-Path $AndroidSdk).Path
$env:JAVA_HOME = (Resolve-Path $Java17).Path
$env:GRADLE_USER_HOME = $GradleHome
$env:EXPO_NO_DOTENV = '1'
$env:EXPO_NO_TELEMETRY = '1'
$env:EXPO_PUBLIC_APP_ENV = 'development'
$env:EXPO_PUBLIC_API_BASE_URL = 'http://10.0.2.2:3001'
$env:EXPO_PUBLIC_PORTAL_BASE_URL = 'http://10.0.2.2:3001'
$env:EXPO_PUBLIC_BRANDED_APP = 'true'
$env:EXPO_PUBLIC_APP_VERSION = '1.0.0'
$env:EXPO_PUBLIC_APP_VERSION_CODE = '1'

$resultPath = Join-Path $destination.FullName 'build-result.json'
$results = if ($SchoolCode -and (Test-Path -LiteralPath $resultPath)) {
  @(Get-Content -Raw -LiteralPath $resultPath | ConvertFrom-Json | Where-Object { $_.code -notin $SchoolCode })
} else { @() }
$results = @($results | Where-Object { $_ })
$work = $null
foreach ($code in $qaCodes) {
  try {
    $school = $onboarded | Where-Object code -eq $code
    $app = Get-Content -Raw (Join-Path $evidence "onboarding/$code-android-configuration.json") | ConvertFrom-Json
    if (-not $school -or -not $app -or $app.schoolId -ne $school.schoolId) {
      throw 'The isolated school app and its branding have not been verified.'
    }
    $assetDirectory = Join-Path $storage "app-assets/$($app.schoolId)/$($app.applicationId)"
    if ($ReuseBuildProject -and -not $work) {
      if (-not $UseNativeTemplate -or $ConfigOnly) { throw 'Reusing a project requires the Android native template.' }
      $work = Get-ChildItem -LiteralPath (Join-Path $source '.expo') -Directory -Filter 'phase15-*' |
        Where-Object { -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) } |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'android/gradlew.bat') } |
        Sort-Object CreationTime -Descending | Select-Object -First 1 -ExpandProperty FullName
      if (-not $work) { throw 'No previously built isolated workspace is available for this school.' }
      # A reused Gradle workspace still needs the current JavaScript and route tree.
      $qaWorkRoot = (Resolve-Path -LiteralPath (Join-Path $source '.expo')).Path
      foreach ($name in @('app', 'src')) {
        $targetDir = Get-Item -LiteralPath (Join-Path $work $name)
        if (-not $targetDir.FullName.StartsWith($qaWorkRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or
            ($targetDir.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
          throw 'Refusing to sync outside a regular directory in the isolated Android workspace.'
        }
        & robocopy (Join-Path $source $name) $targetDir.FullName /MIR /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { throw "Could not sync the current mobile $name sources to the QA project." }
      }
    } elseif (-not $work -or -not $UseNativeTemplate -or $ConfigOnly) {
      $work = Join-Path $source ('.expo/phase15-' + $code + '-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
      New-Item -ItemType Directory -Path $work | Out-Null
      foreach ($name in @('app', 'src', 'assets', 'package.json', 'app.config.ts', 'babel.config.js', 'metro.config.js', 'tsconfig.json', 'react-native.config.js')) {
        Copy-Item -LiteralPath (Join-Path $source $name) -Destination $work -Recurse
      }
      New-Item -ItemType Junction -Path (Join-Path $work 'node_modules') -Target (Join-Path $source 'node_modules') | Out-Null
      $metro = Join-Path $work 'metro.config.js'
      (Get-Content -Raw $metro).Replace('path.resolve(projectRoot, "../..")', 'path.resolve(projectRoot, "../../../..")') | Set-Content $metro
      $typescript = Join-Path $work 'tsconfig.json'
      (Get-Content -Raw $typescript).Replace('../../packages/', '../../../../packages/') | Set-Content $typescript
    }
    foreach ($asset in @{ 'android-icon' = 'icon'; 'adaptive-icon' = 'adaptive-icon'; 'notification-icon' = 'notification-icon'; 'splash' = 'splash' }.GetEnumerator()) {
      Copy-Item -LiteralPath (Join-Path $assetDirectory "$($asset.Key)-v1.png") -Destination (Join-Path $work "assets/build/$($asset.Value).png")
    }
    $env:EXPO_HOME = Join-Path $work '.expo'
    $env:EXPO_PUBLIC_SCHOOL_ID = $school.schoolId
    $env:EXPO_PUBLIC_SCHOOL_CODE = $school.code
    $env:EXPO_PUBLIC_SCHOOL_NAME = $school.name
    $env:EXPO_PUBLIC_APP_NAME = $school.name
    $env:EXPO_PUBLIC_APP_SHORT_NAME = $school.code
    $env:EXPO_PUBLIC_ANDROID_PACKAGE = $app.androidPackage
    $env:EXPO_PUBLIC_PRIMARY_COLOR = $school.primary
    $env:EXPO_PUBLIC_SECONDARY_COLOR = $school.secondary
    $env:EXPO_PUBLIC_BACKGROUND_COLOR = '#FFFFFF'
    $env:EXPO_PUBLIC_SPLASH_BACKGROUND_COLOR = $school.primary

    Push-Location -LiteralPath $work
    try {
      $configuration = & node $expo config --type public --json
      if ($LASTEXITCODE -ne 0) { throw 'Expo public configuration failed.' }
      $config = $configuration | ConvertFrom-Json
      if ($config.android.package -ne $app.androidPackage -or $config.extra.schoolId -ne $school.schoolId -or $config.name -ne $school.name) {
        throw 'Expo configuration does not match the isolated school identity.'
      }
      $configuration | Set-Content (Join-Path $destination.FullName "$code-expo.json")
      if ($ConfigOnly) {
        $results += @{ code = $code; status = 'CONFIGURATION_VERIFIED'; androidPackage = $app.androidPackage }
        continue
      }
      $log = Join-Path $destination.FullName "$code-build.log"
      "Building the isolated Android project for $code" | Set-Content -LiteralPath $log
      $native = Join-Path $work 'android'
      if ($UseNativeTemplate) {
        $template = Join-Path $source 'android'
        if (-not (Test-Path -LiteralPath (Join-Path $native 'gradlew.bat'))) {
          New-Item -ItemType Directory -Path (Join-Path $native 'app') -Force | Out-Null
          foreach ($name in @('gradle', 'gradlew.bat', 'settings.gradle', 'gradle.properties', 'build.gradle')) {
            Copy-Item -LiteralPath (Join-Path $template $name) -Destination $native -Recurse
          }
          foreach ($name in @('src', 'build.gradle', 'proguard-rules.pro')) {
            Copy-Item -LiteralPath (Join-Path $template "app/$name") -Destination (Join-Path $native 'app') -Recurse
          }
        }
        Copy-Item -LiteralPath (Join-Path $template 'app/build.gradle') -Destination (Join-Path $native 'app/build.gradle')
        $debugStore = Join-Path $GradleHome 'phase15-debug.keystore'
        if (-not (Test-Path -LiteralPath $debugStore)) {
          & (Join-Path $env:JAVA_HOME 'bin/keytool.exe') -genkeypair -keystore $debugStore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Android Debug,O=Arclivo QA,C=IN' *> $log
          if ($LASTEXITCODE -ne 0) { throw 'Local Android debug key generation failed.' }
        }
        Copy-Item -LiteralPath $debugStore -Destination (Join-Path $native 'app/debug.keystore')
        & node (Join-Path $PSScriptRoot 'phase15-android-resources.mjs') $work $school.name $school.primary *>> $log
        if ($LASTEXITCODE -ne 0) { throw 'Android branding resources could not be generated.' }
      } else {
        & node $expo prebuild --platform android --no-install *> $log
        if ($LASTEXITCODE -ne 0) { throw 'Expo Android project generation failed.' }
        $gradle = Join-Path $work 'android/app/build.gradle'
        $gradleText = (Get-Content -Raw $gradle) -replace '\breact \{', "react {`n    debuggableVariants = []`n"
        Set-Content -LiteralPath $gradle -Value $gradleText
      }
      # A release-mode binary boots directly into the embedded bundle. Sign it with the
      # isolated QA key and keep Gradle and Kotlin workers from holding shared JARs open.
      $variant = if ($UseNativeTemplate) { 'release' } else { 'debug' }
      $task = if ($UseNativeTemplate) { ':app:assembleRelease' } else { ':app:assembleDebug' }
      $gradleArgs = @('-p', $native, $task, '-ParclivoLocalQaApk=true', '-ParclivoBundleDebug=true',
        '-Pkotlin.compiler.execution.strategy=in-process', '-PreactNativeArchitectures=x86_64',
        '--no-daemon', '--max-workers=1', '--console=plain')
      & (Join-Path $native 'gradlew.bat') @gradleArgs *>> $log
      if ($LASTEXITCODE -ne 0) { throw "Gradle could not assemble the $variant QA APK. See $code-build.log." }
      $filename = ($school.name -replace '[^A-Za-z0-9]+', '_') + '.apk'
      $target = Join-Path $destination.FullName $filename
      Copy-Item -LiteralPath (Join-Path $native "app/build/outputs/apk/$variant/app-$variant.apk") -Destination $target
      $tools = Join-Path $env:ANDROID_HOME 'build-tools/37.0.0'
      $badging = & (Join-Path $tools 'aapt.exe') dump badging $target
      if ($LASTEXITCODE -ne 0 -or -not ($badging | Select-String -SimpleMatch "package: name='$($app.androidPackage)' versionCode='1' versionName='1.0.0'") -or
          -not ($badging | Select-String -SimpleMatch "application-label:'$($school.name)'")) {
        throw 'APK package, label or version does not match the Expo configuration.'
      }
      $badging | Set-Content (Join-Path $destination.FullName "$code-badging.txt")
      & (Join-Path $tools 'apksigner.bat') verify --print-certs $target *> (Join-Path $destination.FullName "$code-signature.txt")
      if ($LASTEXITCODE -ne 0) { throw 'Debug APK signature verification failed.' }
      $results += @{ code = $code; status = 'DEBUG_APK_VERIFIED'; file = $filename; androidPackage = $app.androidPackage; sha256 = (Get-FileHash -Algorithm SHA256 $target).Hash }
    } finally {
      Pop-Location
    }
  } catch {
    $results += @{ code = $code; status = 'FAILED'; detail = $_.Exception.Message }
  } finally {
    ConvertTo-Json -InputObject @($results) -Depth 5 | Set-Content -LiteralPath $resultPath
  }
}

if ($results | Where-Object { $_.status -eq 'FAILED' }) { exit 1 }
