# Teacher examinations and marks test record

## Automated coverage present in source

- `apps/web/src/features/self-service/TeacherMarksPanel.test.tsx` covers the shared employee marks panel.
- `apps/mobile/src/features/academics/marks-validation.test.ts` covers mobile marks validation.
- `tests/phase22/marks-grading-calculations.test.ts` covers grade calculations.
- Teacher website and Android route groups include examination and marks entry screens.

## Phase 4 change

The Teacher dashboard’s pending marks summary now scopes to the employee link, active workspace academic session and the teacher’s assigned class, subject and section. It no longer performs the previous unused empty transaction. Dashboard summary correctness still requires comparison with isolated PostgreSQL marks submissions.

## Workflow status

| Workflow | Status | Evidence / blocker |
| --- | --- | --- |
| Pure marks validation and grade calculations | PASS (automated) | Existing mobile and repository tests are included in the passing suites listed in TEST-RESULTS.md. |
| Assignment-scoped pending marks summary | PARTIALLY VERIFIED | Pure scope regression and TypeScript pass; actual Prisma count is not run against test DB. |
| Save draft, submit, approval and publish lifecycle | BLOCKED | Requires authenticated teacher and approver records in isolated PostgreSQL. |
| Max/min, decimals, absent handling and boundary marks | PARTIALLY VERIFIED | Validation unit source exists; role workflow was not manually exercised. |
| Student/Parent report synchronization and PDF output | NOT TESTED | Cross-portal and document runtime unavailable. |
