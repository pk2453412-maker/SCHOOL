# Phase 7 Remaining Blockers

## Resolved in This Run

- **Expo state write blocker (`EPERM .expo\state.json`)**: Resolved via `EXPO_HOME=${mobileRoot}.expo` in `scripts/export-android.mjs`.
- **Gradle OOM & PowerShell quoting failure**: Resolved via `-Xmx1536m -XX:MaxMetaspaceSize=512m --max-workers=2` and quoted `-P`/`-D` flags.
- **Win32 `MAX_PATH` Ninja native build failures**: Resolved via `short-cxx.gradle` + `C:\r` and `C:\m\1..8` NTFS junctions + `arclivoShortCxxActive` guard in `apps/mobile/android/build.gradle`.
- **Standalone Android APK built, signed (v2 debug/preview), checksummed, and installed on Android 17 emulator**: `app-release.apk` (`53.99 MiB`, `SHA-256: 5372DAD93D6A04D27C69CEDD83A17C6584CB4B38A97C087DFDBC46E759DDAF12`).
- **Critical runtime crash on Android launch (`DEF-708`)**: Fixed `expo-constants` `{}` serialization in `app.config.ts` and `src/config/public-env.ts` with regression test; verified 0 JS errors on `emulator-5554`.
- **Release signing & white-label overrides in `build.gradle`**: Wired `ANDROID_KEYSTORE_*` / `MYAPP_UPLOAD_*` + `ARCLIVO_REQUIRE_RELEASE_SIGNING=true` guard.
- **School download portal metadata (§29), school PWA Web Push (§40), VPS `app-artifacts` backup (§54)**: Implemented and covered by passing unit tests.

## Open Blockers / Pending External Gates

1. **Production signing keystore**: Release keystore/credentials not provisioned in this local environment (preview APK is debug-signed only).
2. **4 live `arclivo_qa` failures from `api-2026-12-19T08-36-55.464Z.json`** (95/99 passed): Needs live QA server re-run (`pnpm qa:mobile:web` + `pnpm qa:mobile:integration`) to confirm/resolve Employee/HR leave `403`, Librarian policy `409`, Accountant period `400`, and CMS admission review `500`.
3. **Physical ARM64 Android phone testing**: Camera/QR, biometric unlock, native push delivery, PDF download, and release update compatibility pending (`arm64-v8a` APK build required).
4. **Physical iPhone Safari PWA & Web Push**: Pending real iPhone hardware and production HTTPS/VAPID credentials.
5. **Production VPS / DNS / TLS / Backup Restore**: Live Linux VPS execution of migrations, `backup-vps.sh`, `verify-vps-backup.sh`, and `docker-compose.restore.yml` not executed from this Windows machine.
