# Teacher Attendance Workflow — Phase 5

Current flow: dashboard assigned classes → register for selected class/date → edit status locally → save a draft or submit. Offline draft queue is used only when the API reports a network failure and offline drafts are enabled.

| Step | Behavior | Verification |
| --- | --- | --- |
| Class/date | Class comes from Teacher dashboard; date is selected by current screen logic | Source reviewed; schedule/date policy not backend-tested |
| Register | `GET /api/v1/school/attendance/students` includes branch, session, class, section and date | Not executed against QA |
| Draft | `POST .../students/bulk` with `submitImmediately: false` | Not executed against QA |
| Offline | Queue receives scoped draft; it is not treated as server persistence | Source reviewed |
| Submit | Latest draft must persist successfully before `POST .../students/submit` | Regression tested with success, false, and thrown save outcomes |
| Refresh/history | Register query invalidated after save/submit | Not verified against database |

Bug fixed: previous submit handler awaited a save function that swallowed failures and then submitted anyway. `submitAttendanceAfterDraftSaved` now gates submit; permanent coverage is in `attendance-submission.test.ts`.

Status: **PARTIALLY_TESTED**. Only the client submit gate is proven. Attendance write, approval/correction behavior and final server confirmation are BLOCKED until an isolated fictional school QA environment is verified.
