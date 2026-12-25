# Teacher attendance test record

## Automated coverage present in source

- `apps/mobile/src/features/academics/attendance-submission.test.ts` covers attendance submission helpers.
- `apps/mobile/tests/mobile-teacher-workflows.test.tsx` covers Teacher attendance screen behavior, including preserving `APPROVED_LEAVE` when applying “Mark All Present”.
- `tests/phase20/student-attendance-and-percentage.test.ts` covers student attendance and percentage rules.
- `tests/phase20/ui-attendance-accessibility.test.tsx` covers attendance UI accessibility contracts.

## Phase 4 regression

Teacher dashboard attendance draft totals now include workspace session and selected branch filters in addition to the assigned class/section scopes. The relevant branch and session count needs isolated PostgreSQL evidence; source coverage alone is not counted as an end-to-end pass.

## Workflow status

| Workflow | Status | Evidence / blocker |
| --- | --- | --- |
| Teacher Android attendance screen and mark-all behavior | PASS (automated) | Mobile suite passed; it preserves `APPROVED_LEAVE` when applying “Mark All Present”. |
| Web attendance forms and validation | NOT TESTED end to end | No authenticated browser session. |
| Duplicate submission and persistence | BLOCKED | Requires isolated PostgreSQL and authenticated test accounts. |
| Class/section/date/period correctness | PARTIALLY VERIFIED | Assignment scoping exists in source; live records not exercised. |
| Holiday behavior | PARTIALLY VERIFIED | Dashboard excludes school/selected-branch holidays from timetable; full attendance holiday policy was not runtime-tested. |
| Parent, Student, Principal and School Admin synchronization | BLOCKED | Requires isolated multi-portal backend data and accounts. |
| Large roster usability (30/60/100+) | NOT TESTED | No synthetic runtime roster rendered on web or Android. |
