# Teacher homework and assignment test record

## Automated coverage present in source

- `apps/web/src/features/self-service/TeacherHomeworkPanel.test.tsx` covers the shared employee homework panel.
- Teacher Android routes include homework list, create, detail and submission review screens.
- Teacher website routes include the Teacher homework page and the shared LMS submission workflows.

These tests and route files are automated/source evidence only; they do not establish a persisted Teacher → Student → Teacher lifecycle.

## Workflow status

| Workflow | Status | Evidence / blocker |
| --- | --- | --- |
| Create, draft, publish, edit and delete | NOT TESTED end to end | Requires authenticated role-specific backend session. |
| Class/section/subject and due date validation | NOT TESTED end to end | Needs synthetic school data and browser/device interaction. |
| Student submit and attachment persistence | BLOCKED | Isolated storage and PostgreSQL services unavailable for this run. |
| Teacher evaluation, feedback and resubmission | BLOCKED | Cross-portal record lifecycle not exercised. |
| Android/web feature parity | PARTIALLY VERIFIED | Both route surfaces exist; runtime business behavior is not compared. |
| Download, preview, large/unsupported files and interruption recovery | NOT TESTED | Requires browser/device and test object storage. |
