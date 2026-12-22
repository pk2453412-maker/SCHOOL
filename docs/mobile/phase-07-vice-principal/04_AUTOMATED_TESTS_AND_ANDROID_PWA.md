# 04 — Automated Tests, Android & PWA Verification (Phase 07 Updated Post-Upgrades)

| Check / Target | Command / Method | Status | Evidence |
| --- | --- | --- | --- |
| Mobile TypeScript | `pnpm --filter @arclivo/mobile typecheck` | PASS | `EXIT=0` (0 errors) |
| Web TypeScript (`mobile-dashboards.service.ts` Phase 07/08 sections & `[role]/route.ts`) | `pnpm --filter @arclivo/web typecheck` (filtered check) | PASS (Phase 07/08 lines) | `0` errors in VP/Coordinator code; pre-existing unrelated web TS errors remain (`mobile-dashboards.service.ts:650` `VerifiedSchoolRequestActor.roleKeys` + other modules) |
| Shared Packages | `pnpm --filter @arclivo/api-client typecheck && test` (+ `permissions`, `academics`, `portal-core` `typecheck`) | PASS | `@arclivo/api-client` `5/5` tests pass; all 4 package typechecks `EXIT=0` |
| ESLint (Phase 07 + 08 modified mobile & web files) | `pnpm --filter @arclivo/mobile exec eslint ...` & `pnpm --filter @arclivo/web exec eslint ...` | PASS | `0` errors (`1` pre-existing warning `role-capabilities.ts:891` `_role`; `5` pre-existing unused import warnings in `mobile-dashboards.service.ts` lines 44–71) |
| Full Mobile Vitest Suite | `pnpm --filter @arclivo/mobile test` | PASS | **`37 passed (37)`** files, **`188 passed (188)`** tests (`9.52s`, `EXIT=0`), including full `tests/phase07-vice-principal.test.tsx` suite |
| Android Hermes JS bundle | `pnpm --filter @arclivo/mobile export:android` | PASS | `ANDROID_EXPORT_EXIT=0`, `dist/android/_expo/static/js/android/entry-79421b64231776315c7e945ba3f8e6f8.hbc` (`8MB`, `3464 modules`, `28 assets`, `17309ms`) |
| Native Android APK build (Gradle) | Not run | NOT EXECUTED | Host RAM constraint; no separate Vice Principal APK |
| iPhone PWA (`apps/web/src/app/app/[schoolSlug]`) | Inspected route & manifest architecture | ARCHITECTURE VERIFIED / LIVE NOT TESTED | Delivered via Next.js `/app/[schoolSlug]` + `/portal`; `apps/mobile` Expo Web export fails (`WEB_EXPORT_EXIT=1`) because `react-native-web` is intentionally not installed |
| Android Emulator / Physical Android / Physical iPhone | Not run | NOT EXECUTED | Docker Desktop offline / no physical device attached |
| Live PostgreSQL E2E (25 workflows) | Docker probe (`docker info`) | BLOCKED | `dockerDesktopLinuxEngine` offline (`DOCKER_EXIT=1`) |

## Note on Pre-existing Warnings
- Non-fatal React `act(...)` stderr warnings and Node `ExperimentalWarning: localStorage is not available`.
- Pre-existing ESLint warning: `src/permissions/role-capabilities.ts:891` (`'_role' is defined but never used`).
- Pre-existing web ESLint unused imports in `apps/web/src/server/mobile/mobile-dashboards.service.ts` (L44, L61, L65, L67, L71).
