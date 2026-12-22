# 09 — Phase 1 Automated Test & Bundle Results

**Executed:** 2026-12-21

| Check | Result | Evidence |
| --- | --- | --- |
| `pnpm --filter @arclivo/mobile typecheck` | **PASS** | `tsc --noEmit` — 0 errors |
| `pnpm --filter @arclivo/mobile exec eslint "app/(hr)" src/features/hr tests/hr-workspace.test.ts tests/hr-workflows.test.tsx` | **PASS** | **0 errors, 0 warnings** |
| `pnpm --filter @arclivo/mobile test` | **PASS** | **28 / 28 test files, 132 / 132 tests** (8.13s) |
| — `tests/hr-workspace.test.ts` | **PASS** | 5/5 tests (HR routing, multi-role isolation, blocking Student/Parent/Teacher, `formatLeaveDays`, Hindi dictionary) |
| — `tests/hr-workflows.test.tsx` | **PASS** | 9/9 jsdom render tests (5 tabs EN & HI, RBAC block, Home KPIs + dept bars, Employees list, Attendance register, Approvals Leave/Corrections switch, More separation, Departments/Designations switch) |
| `pnpm --filter @arclivo/mobile export:android` | **PASS** | 3383 modules in 15.4s; Hermes bundle `entry-4729380227bd2fc194513c8593ffcea2.hbc` (**7.5 MB**), 28 assets |
| Live isolated QA API (`arclivo_qa`) | **BLOCKED (env)** | Docker Desktop engine offline during turn |
| Android APK / Emulator / Physical Android / iPhone Safari PWA | **NOT TESTED** | Host RAM constraint & no physical devices attached |
