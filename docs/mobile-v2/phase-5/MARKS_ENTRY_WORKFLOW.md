# Marks Entry Workflow — Phase 5

Teacher screens read assigned exams and a marks workspace, allow draft entry, and submit marks for review through the existing self-service API. Parent result access reads published result records only. The Phase 5 client result mapper now consumes the nested response fields (`examination.name`, `academicClass.name`, `overallGrade`, `percentage`) returned by the server.

| Stage | Status | Evidence / limit |
| --- | --- | --- |
| Assigned exams list | WIRED_UNVERIFIED_E2E | Source endpoint reviewed |
| Marks roster/workspace | WIRED_UNVERIFIED_E2E | No authenticated roster fetched |
| Draft marks save | WIRED_UNVERIFIED_E2E | Mutation not executed |
| Submit for review | WIRED_UNVERIFIED_E2E | Mutation not executed |
| Approval/publication | BLOCKED | Teacher mobile has no publication action; no reviewer session used |
| Parent published results | PARTIALLY_TESTED | Response-to-label mapping unit tests pass; no real published result loaded |

No grading or pass/fail policy was invented. Exam range validation, decimal persistence, review transitions, unpublished-result denial and report-card document access require isolated backend QA.
