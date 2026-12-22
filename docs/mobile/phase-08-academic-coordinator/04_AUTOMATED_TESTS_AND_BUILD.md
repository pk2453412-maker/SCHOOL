# 04 — Automated Tests, Android & PWA Build Verification (Phase 08)

| Check / Target | Command / Method | Status | Evidence |
| --- | --- | --- | --- |
| Shared Packages Typecheck & Tests | `pnpm --filter @arclivo/api-client typecheck && test`; `typecheck` on `permissions`, `academics`, `portal-core` | PASS | `@arclivo/api-client` **`5/5`** tests pass; all 4 package typechecks `EXIT=0` |
| Mobile TypeScript | `pnpm --filter @arclivo/mobile typecheck` | PASS | `EXIT=0` (`0` errors) |
| Web TypeScript (`mobile-dashboards.service.ts` L1521+ & `[role]/route.ts`) | `pnpm --filter @arclivo/web typecheck` (filtered check) | PASS (Phase 08 lines) | Removed accidental duplicate function; `0` errors in Coordinator backend code (`2` pre-existing errors at `mobile-dashboards.service.ts:650` + unrelated web files remain) |
| ESLint (Mobile + Web Phase 07/08 scope) | `pnpm --filter @arclivo/mobile exec eslint ...` + `pnpm --filter @arclivo/web exec eslint ...` | PASS | `0` errors across all Coordinator & VP files (`1` pre-existing `_role` warning in `role-capabilities.ts:891`, `5` pre-existing unused import warnings in `mobile-dashboards.service.ts`) |
| Full Mobile Vitest Suite | `pnpm --filter @arclivo/mobile test` | PASS | **`37 passed (37)`** files, **`188 passed (188)`** tests (`9.52s`, `EXIT=0`), including **8 tests** in `tests/phase08-academic-coordinator.test.tsx` |
| Android Hermes JS bundle | `pnpm --filter @arclivo/mobile export:android` | PASS | `ANDROID_EXPORT_EXIT=0`, `dist/android/_expo/static/js/android/entry-79421b64231776315c7e945ba3f8e6f8.hbc` (`8MB`, `3464 modules`, `28 assets`, `17309ms`) |
| Expo Web Export (`apps/mobile`) | `npx expo export --platform web --output-dir dist/web` | FAIL (expected) | `WEB_EXPORT_EXIT=1` — `react-native-web` is not installed in `apps/mobile`; iPhone PWA is served via Next.js `apps/web/src/app/app/[schoolSlug]` |
| Native Android APK build (Gradle) | Not run | NOT EXECUTED | Host RAM constraint; no separate Academic Coordinator APK |
| Android Emulator / Physical Android / Physical iPhone Safari PWA | Not run | NOT EXECUTED | Live Docker/PostgreSQL backend offline (`DOCKER_EXIT=1`) |
| Live PostgreSQL E2E (30 workflows) | Docker probe (`docker info`) | BLOCKED | `dockerDesktopLinuxEngine` offline (`DOCKER_EXIT=1`) |
