# API Integration Matrix — Phase 5

The route inventory contains 31 distinct method/path templates used by Parent and Teacher screens. All are source integrations; **0 were executed against an authenticated isolated QA backend**. Read and write behavior below is not represented as a live contract pass.

| Workspace | Method and route template | Intended scope | Status |
| --- | --- | --- | --- |
| Parent | `GET /api/v1/mobile/dashboards/parent?studentId=` | Verified linked child dashboard | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/self-service/parent/attendance?studentId=` | Linked child attendance | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/self-service/parent/homework?studentId=` | Linked child published assignments | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/self-service/parent/results?studentId=` | Published results for linked child | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/fees/students/{studentId}/ledger` | Fee permission and linked student | WIRED_UNVERIFIED_E2E |
| Parent | `POST /api/v1/school/payments/checkout` | Configured provider and selected invoice | WIRED_UNVERIFIED_E2E; never invoked |
| Parent | `POST /api/v1/school/payments/verify` | Server-side order/payment verification | WIRED_UNVERIFIED_E2E; never invoked |
| Parent | `GET /api/v1/school/communication/inbox` | Permission-gated communication inbox | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/communication/announcements` | School notices | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/self-service/parent/leave?studentId=` | Linked child requests | WIRED_UNVERIFIED_E2E |
| Parent | `POST /api/v1/school/self-service/parent/leave` | Leave submission for linked child | WIRED_UNVERIFIED_E2E; never invoked |
| Parent | `GET /api/v1/school/self-service/parent/meetings?studentId=` | Linked child meeting slots/bookings | WIRED_UNVERIFIED_E2E |
| Parent | `POST /api/v1/school/self-service/parent/meetings` | Meeting booking | WIRED_UNVERIFIED_E2E; never invoked |
| Parent | `GET /api/v1/school/self-service/parent/documents?studentId=` | Released child documents | WIRED_UNVERIFIED_E2E |
| Parent | `GET /api/v1/school/self-service/parent/documents/{assetId}?studentId=` | Authorized private document download | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `GET /api/v1/mobile/dashboards/teacher` | Assigned schedule/classes/dashboard | WIRED_UNVERIFIED_E2E |
| Teacher | `GET /api/v1/school/attendance/students?...` | Assigned branch/class/section/session/date register | WIRED_UNVERIFIED_E2E |
| Teacher | `POST /api/v1/school/attendance/students/bulk` | Attendance draft for assigned roster | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `POST /api/v1/school/attendance/students/submit` | Submit an existing saved register | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `GET /api/v1/school/lms/assignments` | Authorized assignment list | WIRED_UNVERIFIED_E2E |
| Teacher | `POST /api/v1/school/lms/assignments` | Create assignment | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `POST /api/v1/school/lms/assignments/{id}/publish` | Publish assignment | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `GET /api/v1/school/lms/submissions?...` | Assignment submissions | WIRED_UNVERIFIED_E2E |
| Teacher | `POST /api/v1/school/lms/submissions/{id}/grade` | Grade authorized submission | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `GET /api/v1/school/self-service/teacher/marks/examinations` | Assigned examination list | WIRED_UNVERIFIED_E2E |
| Teacher | `GET /api/v1/school/self-service/teacher/marks/{examId}` | Assigned marks workspace | WIRED_UNVERIFIED_E2E |
| Teacher | `POST /api/v1/school/self-service/teacher/marks/{examId}/bulk` | Save draft or submit marks for review | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `GET /api/v1/school/self-service/teacher/lesson-plans` | Assigned lesson plans | WIRED_UNVERIFIED_E2E |
| Teacher | `POST /api/v1/school/self-service/teacher/lesson-plans/{id}/review` | Existing completion/status action | WIRED_UNVERIFIED_E2E; never invoked |
| Teacher | `GET /api/v1/school/self-service/teacher/meetings` | Teacher meetings | WIRED_UNVERIFIED_E2E |
| Teacher | `PATCH /api/v1/school/self-service/teacher/meetings` | Meeting status update | WIRED_UNVERIFIED_E2E; never invoked |

`apps/mobile/src/api/session-client.ts` supports `AbortSignal`; Parent child-scoped read query functions now pass React Query cancellation signals. Local tests mock the HTTP transport and do not prove route schemas, database persistence, or server authorization.
