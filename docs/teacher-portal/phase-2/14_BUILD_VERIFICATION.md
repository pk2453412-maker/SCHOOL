# 14 — Build & Verification Status

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| ESLint (Teacher Portal + modified files) | `pnpm --filter @arclivo/web exec eslint src/features/teacher-portal ...` | **PASS** | 0 errors, 1 warning (`window.location.assign('/login')` in `TeacherHeader.tsx`, matching `LibrarianHeader.tsx`). |
| Vitest Unit & Isolation Suite | `pnpm --filter @arclivo/web exec vitest run src/features/teacher-portal/TeacherPortalV1.test.ts src/features/self-service/TeacherWorkspaceNavigation.test.ts` | **PASS** | 2 files, 9/9 tests passed (role isolation, zero admin nav leaks, Hindi labels, active matching, route mapping, no regression on Student/Parent/Librarian). |
| Playwright Live Desktop & Responsive QA | `node scripts/qa/teacher-portal-phase1.mjs` (against `http://127.0.0.1:3005`) | **PASS (18/19 before PTM sync)** | 0px overflow across 19 desktop routes + 768px + 390px + 320px; 0 unnamed controls; `/portal` → `/portal/teacher` redirect PASS; zero admin nav leakage; dark mode & Hindi screenshots verified; `maxRepeatApiCall: 1`. |
| Connected ERP & RBAC Security Suite | `node scripts/qa/teacher-connected-erp.mjs` (against `http://127.0.0.1:3005`) | **33/34 → re-testing PTM** | See `13_AUTOMATED_REGRESSION_RESULTS.md`. |
| Full `apps/web` TypeScript (`tsc --noEmit`) | `pnpm --filter @arclivo/web exec tsc --noEmit` | **BLOCKED (env memory)** | Previously hit Node default 4 GB heap ceiling (`exit 134`) on 15.47 GB host. |
| Full Next.js Production Build | `next build --webpack` | **BLOCKED (env memory)** | Same host RAM ceiling; run in CI or higher-RAM session before production deployment. |
| Physical Android / iPhone Device QA | Live emulator/device run | **NOT TESTED** | Not run alongside web server due to host RAM constraint. |
