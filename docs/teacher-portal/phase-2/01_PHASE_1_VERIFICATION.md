# 01 — Phase 1 Verification (Teacher Portal Phase 2)

- Dedicated Teacher Dashboard exists at `/portal/teacher` (`TeacherDashboardView.tsx`).
- Dedicated Teacher Sidebar exists (`TeacherSidebar.tsx`) with 6 domain-specific groups (`Workspace`, `Teaching & Learning`, `Assessments`, `Communication`, `Employee Services`, `Personal`).
- `/portal` redirects teacher-only accounts (`isTeacherOnlyActor`) to `/portal/teacher` — **verified live via Playwright**.
- Administrative entries (`Manage Academic Sessions`, `School Configuration`, `School Setup`, `Business Services`, `Platform Billing`, `Subscription`) are excluded — **verified live (`leaked: []`)**.
- Multi-role accounts (`TEACHER` + `SCHOOL_ADMIN` / `PRINCIPAL` / etc.) retain `SchoolPortalLayout` — **verified via unit test (`TeacherPortalV1.test.ts`)**.
- 6 legacy colliding files under `apps/web/src/app/(self-service)/portal/teacher/` were discovered via Playwright and removed cleanly.
- Infinite `useEffect` fetch loop caused by unstable `useTeacherT().t` was caught in server logs and fixed (`maxRepeatApiCall: 1`).
