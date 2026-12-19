# Homework and Evaluation Workflow — Phase 5

Existing Teacher surfaces are assignment listing, create, draft publication, submission review, and grading. Parent homework monitoring reads the linked-child homework endpoint. The app has the API calls required for a connected journey but there is no safe isolated Parent–Teacher–Student QA environment in this checkout.

| Stage | Route/API | Status |
| --- | --- | --- |
| Teacher reads assignments | `GET /api/v1/school/lms/assignments` | WIRED_UNVERIFIED_E2E |
| Create assignment | `POST /api/v1/school/lms/assignments` | WIRED_UNVERIFIED_E2E |
| Publish draft | `POST /api/v1/school/lms/assignments/{id}/publish` | WIRED_UNVERIFIED_E2E; not invoked |
| Review submissions | `GET /api/v1/school/lms/submissions` | WIRED_UNVERIFIED_E2E |
| Grade submission | `POST /api/v1/school/lms/submissions/{id}/grade` | WIRED_UNVERIFIED_E2E; not invoked |
| Parent views child homework | `GET /api/v1/school/self-service/parent/homework?studentId=` | WIRED_UNVERIFIED_E2E |
| Student submits work and sees feedback | Existing Student workspace and LMS APIs | No connected journey executed in Phase 5 |

Attachments, upload recovery, cross-role feedback visibility, due-date validation and duplicate submissions are not accepted as PASS without an isolated integration run.
