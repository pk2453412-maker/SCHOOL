# Phase 12 Remaining Blockers & External Dependencies

1. **Offline pnpm Store Missing `expo-location@58.0.24` / `expo-task-manager@58.0.16` (Pre-existing Phase 11 Dependency)**
   - **Impact**: `pnpm --filter @arclivo/mobile export:android` aborts at `app.config` plugin resolution (`Failed to resolve plugin for module "expo-location"`), and 2 Phase 11 Driver mobile tests (`phase11-driver-workspace.test.tsx`, `phase11-responsive.test.tsx`) fail on module import. Native Android APK compilation requires restoring online npm/pnpm registry access or hydrating the offline store.
   - **Phase 12 Status**: All 13 dependencies used directly by Phase 12 (`expo-camera`, `expo-secure-store`, `expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-sharing`, `expo-local-authentication`, `expo-notifications`, `qrcode`, `react-native-svg`, `lucide-react-native`, `@tanstack/react-query`, `zustand`) are installed and verified.

2. **Physical Device Hardware Unavailable in Local Workspace**
   - Physical Android APK installation/camera/notifications test and physical iPhone Safari PWA home-screen testing could not be performed in this environment (`NOT TESTED ON PHYSICAL HARDWARE`).

3. **Full Live Multi-Container ERP Staging / Compose Engine**
   - Docker Engine & live multi-tenant HTTP end-to-end staging seed were not launched against a live remote DB; schema/RLS migration integrity was verified in isolated PGlite Postgres (`scripts/qa/hostel-phase12-migration.mjs`), and backend service transactions were verified via deterministic unit/integration suites (`tests/qa/phase12-hostel-backend.test.ts`).

4. **Pre-Existing Repo-Wide TypeScript & Lint Errors Outside Phase 12**
   - `packages/operations` has 1 pre-existing `tsc` error in `src/transport/hmac-sha256.ts`.
   - `apps/web` has pre-existing `tsc` diagnostics in `src/app/(portal)/portal/hr/*`, `src/server/library/*`, `src/server/operations/transport-dashboard-enricher.ts`, `src/features/operations/HostelWardenWorkspace.test.tsx` (`.toBeVisible()`), and pre-existing `manageHostelFacility` lines in `src/server/operations/hostel-workspace.service.ts`.
   - `pnpm --filter @arclivo/web exec eslint` reported **0 errors** across all 10 modified/created Phase 12 web files.
