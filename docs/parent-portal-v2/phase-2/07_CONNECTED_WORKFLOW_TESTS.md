# Phase 2 — Connected Workflow Verification

## Automated Unit & Component Coverage (Executed)
- `pnpm vitest run apps/web/src/features/self-service/` → **18/18 test files, 42/42 tests PASS**
  - `ParentPortalV2.test.ts` (5/5) — actor isolation, preview removal, per-child permission gating, active route matching, currency & greeting formatting
  - `StudentPortalV2.test.ts` (6/6) — confirms zero Student Portal 2.0 regression
  - `ParentAttendancePanel.test.tsx` (3/3)
  - `ParentDocumentsPanel.test.tsx` (2/2)
  - `ParentFinanceCenter.test.tsx` (1/1)
  - `ParentLearningPanel.test.tsx` (1/1)
  - `ParentMeetingsPanel.test.tsx` (2/2)
  - `ParentMeetingsService.test.ts` (3/3)
  - `TeacherHomeworkPanel.test.tsx` (2/2), `TeacherMarksPanel.test.tsx` (2/2), `TeacherClassroomsPanel.test.tsx` (1/1), `TeacherLessonPlansPanel.test.tsx` (2/2)
  - `StudentDocumentsPanel.test.tsx` (1/1), `StudentLearningPanel.test.tsx` (1/1)
  - `EmployeeSelfServiceService.test.ts` (5/5), `EmployeeTasksPanel.test.tsx` (1/1), `PersonalProfileService.test.ts` (2/2), `ServiceRequestsPanel.test.tsx` (2/2)

## Live PostgreSQL Connected E2E (Blocked — External Environment)
- Dev PostgreSQL (`127.0.0.1:55432`) is online but contains `0` school records.
- Isolated QA Compose PostgreSQL (`127.0.0.1:55433`) is offline.
- Therefore, live cross-portal database E2E flows (Teacher marking attendance → Student/Parent verifying live DB update, live PDF generation inspection of report cards/admit cards against seeded Family A–D accounts) are honestly marked **BLOCKED** pending starting and seeding the isolated QA database.
