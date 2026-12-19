# APK Artifact Manifest

## Built Android Preview APK (Verified & Emulator-Tested)

| Property | Evidence |
| --- | --- |
| Status | **BUILT, VERIFIED & EMULATOR-TESTED (Local Preview / Debug-Signed — NOT Production-Signed)** |
| Filesystem path | `C:\Users\i-Windows\Documents\BOT\apps\mobile\android\app\build\outputs\apk\release\app-release.apk` |
| Size | 56,607,907 bytes (53.99 MiB) |
| SHA-256 | `5372DAD93D6A04D27C69CEDD83A17C6584CB4B38A97C087DFDBC46E759DDAF12` |
| Package identifier | `com.arclivo.school.sunrise` |
| Application label | `Sunrise Public School` |
| Version name | `1.0.0` |
| Version code | `1` |
| Native ABI | `x86_64` (emulator preview build; build `arm64-v8a` for physical ARM64 phones) |
| `minSdkVersion` | `24` (Android 7.0) |
| `targetSdkVersion` | `36` |
| `compileSdkVersion` | `37` (Android 17) |
| Minification (R8) | Disabled for local preview (`-Pandroid.enableMinifyInReleaseBuilds=false`) |
| Signing | Local Android Debug keystore (`CN=Android Debug`, APK Signature Scheme v2 verified) |
| Build command | `gradlew.bat -I short-cxx.gradle :app:assembleRelease --no-daemon --max-workers=2 -PreactNativeArchitectures=x86_64 -Pandroid.enableMinifyInReleaseBuilds=false -Pkotlin.compiler.execution.strategy=in-process -Dorg.gradle.jvmargs="-Xmx1536m -XX:MaxMetaspaceSize=512m"` |
| Incremental rebuild duration | `BUILD SUCCESSFUL in 3m 28s` (983 actionable tasks: 38 executed, 945 up-to-date) |

> Note: Initial build (`460EF3A5DEFCA4BFE3B826E3DEB31AF1B0E79F89C65AE4B1147E315C9D164F5B`, 56,606,779 bytes) revealed a real launch crash caused by `expo-constants` serializing `null` values in `app.config.ts` `extra` as `{}`. The rebuilt artifact above includes the fix in both `app.config.ts` and `src/config/public-env.ts` and launches cleanly with zero JS/native errors on `emulator-5554`.

## Declared Permissions (from `aapt dump badging`)

- Active core permissions: `CAMERA`, `INTERNET`, `POST_NOTIFICATIONS`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE` (`maxSdkVersion=32`), `SYSTEM_ALERT_WINDOW`, `com.google.android.c2dm.permission.RECEIVE`, `com.arclivo.school.sunrise.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, plus badge permissions contributed by notification libraries.
- Blocked privacy-sensitive permissions confirmed **absent**: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `RECORD_AUDIO`, `READ_CONTACTS`.

## Standalone Hermes JS Export Artifact

| Property | Evidence |
| --- | --- |
| Output directory | `C:\Users\i-Windows\Documents\BOT\apps\mobile\dist\android` |
| Hermes bundle | `entry-34e529316121d8f8b2566a011a3fe03e.hbc` |
| Bundle size | 7,217,460 bytes (6.88 MiB) |
| Bundle SHA-256 | `BEB909B5FC5758EB679960CD564EEA74ED122F50CADE229D96791779938DC535` |
| Export command | `pnpm --filter @arclivo/mobile export:android` |
| Export status | **PASS** |
