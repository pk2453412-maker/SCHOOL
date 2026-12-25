# Student attendance test record

## Automated source coverage

- `tests/phase20/student-attendance-and-percentage.test.ts` covers student attendance and percentage calculations.
- `apps/mobile/tests/mobile-student-workflows.test.ts` covers Student API contracts and scoped self-service capabilities.
- `apps/mobile/tests/visual/capture-student-phase4.test.tsx` renders Student attendance and portal views with synthetic data.

## Workflow record

| Check | Status | Evidence / blocker |
| --- | --- | --- |
| Attendance percentage and status rules | PASS (automated suite) | Repository suite passed; see TEST-RESULTS.md. |
| Android calendar, period and monthly navigation | NOT TESTED on device | No Android SDK or device. |
| Web date/session filters and correction form | NOT TESTED end to end | No authenticated browser session. |
| Teacher update → Student/Parent synchronization | BLOCKED | Isolated PostgreSQL service and role test accounts unavailable. |
| Correction request → approval → report update | BLOCKED | Requires multi-role DB workflow and persistence. |
| Date/timezone and holiday edge cases | PARTIALLY VERIFIED | Source uses school timezone; DB-backed school rules not exercised. |
