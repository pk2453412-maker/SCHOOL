# Vice Principal bug tracker

## Confirmed defects fixed

| ID | Priority | Problem | Root cause | Fix applied | Retest status |
| --- | --- | --- | --- | --- | --- |
| VP-001 | P1 | Daily operations and substitute assignment could request the wrong school day and compare timetable periods against the device's local clock. | Both screens derived dates and minutes from the device/UTC clock, while the dashboard/API uses the school's configured timezone. | Added a timezone-aware local clock helper and used it for operations date, period bucketing and substitution date/query. | Regression test added for an Asia/Kolkata UTC date rollover; automated test status is recorded in `TEST-RESULTS.md`. Database schedule parity remains blocked. |
| VP-002 | P1 | Vice Principal dashboard's upcoming exams could include past/completed exams and were not sorted nearest-first. | Dashboard only excluded archived/cancelled statuses and sliced repository order without date filtering or sorting. | Reused the school leadership upcoming-exam selector: active schedule statuses only, school-local date boundary, nearest-first order and bounded result. | Regression test added for status/date filtering and order; automated test status is recorded in `TEST-RESULTS.md`. Live DB comparison remains blocked. |

## Capability and backend boundaries

The implementation preserves the `VICE_PRINCIPAL` grants. No Principal-only result approval/publication, finance, payroll or broad HR permissions were added. Existing Phase 7 discovery also found backend-absent extensions: classroom observations, student discipline/incidents, a dedicated parent complaints API, leadership PTM scheduling, timetable override cancel/reassign, school-wide task mutations and facilities/maintenance. These are not implemented as placeholder features.

## Verification blockers

| ID | Blocked area | Exact reason | Next evidence needed |
| --- | --- | --- | --- |
| VP-B01 | PostgreSQL and cross-portal workflows | Isolated PostgreSQL/Redis service is unavailable because Docker Desktop's Linux engine did not connect. | Start isolated QA services and use synthetic accounts/records only. |
| VP-B02 | Website and PWA browser/runtime/screenshots | No authenticated Vice Principal browser session was available. | Run responsive checks and install/offline/update flows with a test account. |
| VP-B03 | Android native runtime | No emulator/device or Android SDK/`adb` environment is available. | Exercise the shared Android app on a supported emulator/device. |
