# Android APK Build Engine

## Pipeline Workflow

1. **Configuration Snapshot:** `triggerAndroidAppBuild` freezes the latest `ApplicationVersion` snapshot hash (`SHA-256`), validates signing identity provisioning, and records an idempotent `ApplicationBuildJob` in PostgreSQL (`arclivo-mobile-app-builds` queue).
2. **BullMQ Execution (`apps/worker/src/index.ts`):** When `MOBILE_RUN_ANDROID_BUILDS=true`, the worker executes `concurrency: 1` (rate-limited) jobs, claiming the `QUEUED` build inside `withTenantTransaction` and verifying canonical snapshot integrity.
3. **Isolated Workspace Compilation (`infrastructure/mobile-build/scripts/build-apk.sh`):**
   - Creates `mktemp` workspace under `$MOBILE_BUILD_WORK_ROOT`.
   - Extracts clean master source tree (excluding local `.env`, existing `android/`, stale `node_modules`).
   - Copies approved school branding assets (`icon`, `adaptive-icon`, `splash`, `notification-icon`).
   - Injects public `EXPO_PUBLIC_*` branding and locked `EXPO_PUBLIC_SCHOOL_ID`.
   - Runs `pnpm --filter @arclivo/mobile exec expo prebuild --platform android --no-install` and `./gradlew assembleRelease`.
4. **Signing & Verification:** Runs `zipalign`, `apksigner sign`, `apksigner verify --verbose`, `aapt dump badging` package/version match, and SHA-256 checksum verification before atomically moving the immutable APK into `storage/app-artifacts/<schoolId>/android/<buildId>/school-app.apk`.

## State Machine

Authoritative states persisted in PostgreSQL `android_builds`:

`DRAFT` -> `VALIDATING` -> `QUEUED` -> `PREPARING` -> `BUILDING` -> `SIGNING` -> `VERIFYING` -> `COMPLETED` (or `FAILED` / `CANCELLED`).

Failed or cancelled builds may be retried via `POST /api/v1/platform/mobile-apps/builds/:buildId/retry` cleanly.
