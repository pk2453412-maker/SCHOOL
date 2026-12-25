# Student homework and assignment test record

## Automated source coverage

- `apps/mobile/tests/mobile-student-workflows.test.ts` checks Student endpoints, scoped permissions and local homework draft isolation by school and user.
- Student Android has homework list/detail screens and local draft storage; web has the shared Student homework view and authenticated self-service API routes.
- `apps/web/src/features/self-service/TeacherHomeworkPanel.test.tsx` covers the other side of the shared homework workflow, not Student submission persistence.

## Workflow record

| Check | Status | Evidence / blocker |
| --- | --- | --- |
| Local draft isolation and cleanup | PASS (automated) | Student mobile workflow test passed 5 tests; see TEST-RESULTS.md. |
| Submit/resubmit and feedback persistence | BLOCKED | Requires isolated PostgreSQL and test file storage. |
| Attachment size, invalid type and interrupted upload | NOT TESTED | Needs storage service and browser/device picker. |
| Due date and late submission rules | NOT TESTED end to end | Needs synthetic assignment and school policy data. |
| Draft/returned/submitted status in teacher and parent portals | BLOCKED | Cross-role database workflow unavailable. |
| Offline/background/resume during upload | NOT TESTED | Android runtime unavailable. |
