# White-label Phase 2 progress

Status on 14 December 2026 is **NOT_READY**. Distribution code, release management, permission matrices (`platform.mobile_apps.*` & `school.mobile_app.*`), bilingual Android/iPhone installation & update flows, Next.js webpack build (`226/226` static pages), Expo Android Hermes export (`3,176` modules), and all offline TypeScript/Vitest checks are verified. Mandatory native Android APK compilation/signing (`java`/`ANDROID_SDK_ROOT` unavailable), live PostgreSQL RLS acceptance (`30` DB-gated tests skipped on host), Redis runtime rollouts, and iPhone/Android physical device acceptance remain open.

- The release database uses independent Android and iPhone pointers, app-level locking, immutable snapshots and approved evidence, history, version checks, and restricted-role tests.
- Installed Android builds can query their embedded school distribution origin. The update prompt opens the approved school download page for OS-confirmed installation.
- School domains serve separate download and Safari guidance. Website editors can add the School Application Download block and link to the canonical page from navigation.
- The platform application detail supports creating versions, entering verification evidence, approving, publishing one or both platforms, scheduling, and withdrawing. The bulk manager prepares per-school targets and draws its status from actual build and release rows.
- School administrators can retrieve QR codes, the A4 installation poster, recent releases and observed download counts. Branding and update requests use the existing support ticket workflow.

Remaining gaps include device acceptance, complete ERP access inside the installed PWA scope, an automated production artifact retention and restore drill, and release-grade verification of the Android build and worker infrastructure. [Final verdict](FINAL_READINESS_REPORT.md) · [Test evidence](FINAL_TEST_REPORT.md)

## Main implementation locations

- Release policy, versioning, artifact checks and device guidance are under `packages/app-generator/src`.
- Release schema, index and policy migrations, publication transaction, and real PostgreSQL tests are under `packages/database`.
- Public installation routes, school console, platform workflows and analytics are under `apps/web/src/app` and `apps/web/src/features/mobile-app-management`.
- Scheduled publication and batch dispatch are under `apps/worker/src`. The Android update prompt is under `apps/mobile/src/components`.
- The website-builder registry and section live under `packages/website-builder/src`. The Android build script is under `infrastructure/mobile-build`. Production and staging Compose share an explicit private artifact root.
