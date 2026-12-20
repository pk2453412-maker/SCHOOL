# Parent Portal — Consolidated Defect Register (Phases 1–3)

| ID | Severity | Module | Issue | Fix | Status |
|---|---|---|---|---|---|
| PP-01 | P1 | Dashboard Presets | `PARENT` preset displayed `"Parent / Guardian Portal Preview"` + `school.profile_overview` | Replaced with `"Parent Family Workspace"` | FIXED & TESTED |
| PP-02 | P1 | Routing | Parent-only actors landed on admin `SchoolDashboardWorkspace` | Added `isParentOnlyActor()` redirect to `/portal/parent` | FIXED & ESLINT/TS CLEAN |
| PP-03 | P2 | Shell | Parent routes rendered in generic `SelfServicePortalShell` | Routed parent & parent-only account routes into `ParentPortalShell` | FIXED & ESLINT/TS CLEAN |
| PP-04 | P3 | Dashboard View | `react-hooks/purity` error (`Date.now()` in `useMemo`) | Switched to timezone-aligned ISO date string comparison | FIXED & ESLINT CLEAN |
| PP-05 | P4 | Timetable View | `react-hooks/exhaustive-deps` warning on `weekDays` | Wrapped `weekDays` in `useMemo` | FIXED & ESLINT CLEAN |
| PP-06 | P1 | Navigation Service | `Promise.all()` inside Prisma interactive transaction caused `pg` deprecation warning & timeout risk | Switched to sequential awaits inside `withTenantTransaction` | FIXED & ESLINT CLEAN |
| PP-07 | P3 | Self-Service Layout | Unnecessary cross-role DB lookup on single-role renders | Skipped cross-role resolver for student-only / parent-only actors | FIXED & ESLINT CLEAN |
