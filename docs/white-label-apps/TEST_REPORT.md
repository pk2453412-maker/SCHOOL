# White-Label Phase 1 Test Report

## Executed Automated Tests (Current Checkpoint — 2026-12-14)

- `packages/app-generator/src/white-label-phase1.test.ts` (Vitest): **4/4 tests passed**
  - Independent package IDs, Expo env generation, isolated iPhone PWA manifests, and scoped service workers across **Sunrise Public School** (`#DC2626`), **Oxford International School** (`#2563EB`), and **Green Valley School** (`#15803D`).
  - Injection markup rejection, reserved namespace enforcement, and WCAG contrast rejection.
  - Real `node:zlib` PNG asset synthesis + binary magic-byte inspection + SVG/MIME spoofing rejection.
  - Build state machine transitions, secret log scrubbing, signing reference creation + certificate matching, entitlement filtering, and 20 demonstration previews.
- `packages/app-generator/src/releases/release-policy.test.ts` (Vitest): **6/6 tests passed**.
- `apps/web/src/server/white-label/mobile-apps.service.test.ts` (Vitest): **4/4 tests passed**
  - Three-school creation & public config isolation (`Sunrise`, `Oxford`, `Green Valley`).
  - Duplicate Android package conflict rejection (`409`) and subscription entitlement blocking (`403`).
  - Dedicated `manage_signing` and `download_artifacts` least-privilege RBAC enforcement and masked keystore output.
  - Android build queueing, cancellation, and retry state lifecycle.
- `apps/web/src/features/mobile-app-management/android-download.test.ts` (Vitest): **2/2 tests passed**.
- `apps/mobile` test suite (`vitest.config.ts`): **6 files / 20 tests passed** (including `tests/mobile-white-label-lock.test.ts` verifying school-lock enforcement across auth store, workspace switch, and shared-device logout).
- `npx`/`local expo.cmd export --platform android`: **exit 0** (3,176 modules bundled cleanly; Hermes `.hbc` bundle emitted into disposable output directory and cleaned).
- Root Vitest suite (`--maxWorkers=2 --testTimeout=30000`): **84 files / 356 tests passed**, **19 files / 30 database-gated tests skipped** (`TENANT_TEST_DATABASE_URL` absent on host).
- Security Vitest suite (`vitest.security.config.ts`): **5 files / 28 tests passed**.

## Items Classified `BLOCKED` / `EXTERNAL_CONFIGURATION_REQUIRED`

- **Native Android APK compilation (`expo prebuild` + `./gradlew assembleRelease` + `apksigner`):** `BLOCKED` on this host (`java`, `javac`, `keytool`, `gradle`, `apksigner`, `ANDROID_SDK_ROOT` unavailable).
- **Android APK device/emulator installation:** `BLOCKED` (no ADB/emulator/device or compiled APK).
- **iPhone Safari Add-to-Home-Screen device verification:** `BLOCKED` (no physical iPhone hardware/Xcode on host).
- **Live PostgreSQL RLS verification (`TENANT_TEST_DATABASE_URL`) & BullMQ live Redis worker run:** `EXTERNAL_CONFIGURATION_REQUIRED` (no live Postgres/Redis instance running in this environment).
