# Integration & Regression Test Report (Phase 2)

## Automated Test Suites Executed
| Command | Files | Tests | Status |
| --- | --- | --- | --- |
| `pnpm vitest run apps/web/src/features/self-service/ packages/lms/ packages/attendance/ packages/examinations/` | 24 / 24 | 62 / 62 | PASS |
| `pnpm vitest run apps/web/src/server/lms/` | 1 / 1 | 2 / 2 | PASS |
| `pnpm --filter @arclivo/web exec eslint src/features/student-portal/ "src/app/(self-service)/portal/student/"` | All Student Portal V2 files | 0 errors (2 intentional sign-out warnings) | PASS |
| `pnpm --filter @arclivo/web exec tsc --noEmit` (filtered to Student Portal V2) | All Student Portal V2 files | 0 errors | PASS |

## Live Database E2E Status
- **BLOCKED / NOT EXECUTED**: `127.0.0.1:55432` has `0` schools (`SCHOOLS: []`) and isolated QA Compose DB (`127.0.0.1:55433`) is offline. No fabricated E2E results are claimed.
- Covered tests include Teacher homework draft/publish (`TeacherHomeworkPanel.test.tsx`), Teacher marks (`TeacherMarksPanel.test.tsx`), Teacher lesson plans (`TeacherLessonPlansPanel.test.tsx`), Parent attendance/learning/documents/finance/meetings, Student learning/documents, `lms-auth.test.ts`, LMS submissions/assignments/lessons core packages, Attendance & Leave core, Examinations & marks scope, and `StudentPortalV2.test.ts` (6 tests).
