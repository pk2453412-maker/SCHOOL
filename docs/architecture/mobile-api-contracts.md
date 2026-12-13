# Mobile API contracts for Phase 29

Phase 28 additions now available to the authenticated web client:

- GET /api/v1/school/self-service/student/profile and /employee/profile: current personal identity and enrollment/employment context.
- GET /api/v1/school/self-service/employee/tasks and PATCH /employee/tasks/:taskId: active employee assignments and audited start/completion updates.
- GET /api/v1/school/self-service/employee/assets: own assigned-asset history.
- GET|POST /api/v1/school/self-service/parent/meetings and PATCH /parent/meetings/:bookingId: active-session guardian-scoped slot discovery, atomic booking, and own-booking cancellation.
- GET|POST /api/v1/school/self-service/requests: membership-scoped request history and school support/profile-correction submissions.
- GET /api/v1/school/fees/students/:studentId/ledger: verified guardian fee ledger; draft and cancelled invoices are omitted for linked guardians.
- GET /api/v1/school/fees/receipts/:receiptId/pdf: private receipt download through existing finance authorization.

Current versioned endpoints are under `/api/v1/`. Phase 28 uses:

| Endpoint                                                                    | Behavior                                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `GET /school/self-service`                                                  | Membership-scoped portal identity discovery                                                                  |
| `GET /school/self-service/student/attendance`                               | Own current-session attendance                                                                               |
| `GET /school/self-service/student/timetable?date=YYYY-MM-DD`                | Own published timetable and active overrides                                                                 |
| `GET /school/self-service/student/results`                                  | Own published results                                                                                        |
| `GET /school/self-service/student/homework`                                 | Own published classroom audience-matched assignments                                                         |
| `GET /school/self-service/student/documents`                                | Own private documents and issued student cards/certificates                                                  |
| `GET /school/self-service/student/documents/:fileAssetId`                   | Own private document stream; rechecks identity link on every request                                         |
| `GET /school/self-service/student/quizzes`                                  | Published quizzes for active enrolled classes and courses                                                    |
| `GET /school/self-service/student/quizzes/attempts/:attemptId/result`       | Own quiz result only after release policy permits it                                                         |
| `GET /school/self-service/parent/attendance?month=YYYY-MM&studentId=<uuid>` | Verified children with attendance access; optional child selection is revalidated per request                |
| `GET /school/self-service/parent/results?studentId=<uuid>`                  | Published results for children with academic access; optional child selection is revalidated per request     |
| `GET /school/self-service/parent/homework?studentId=<uuid>`                 | Published assignments for children with academic access; optional child selection is revalidated per request |
| `GET /school/self-service/parent/results`                                   | Verified children with academic access, published results only                                               |
| `GET /school/self-service/parent/homework`                                  | Verified children with academic access and classroom audience match                                          |
| `GET \| POST /school/self-service/parent/leave`                             | List own submitted child leave requests and submit for school approval                                       |
| `GET \| POST /school/self-service/parent/meetings`                          | Available meeting slots and bookings; booking requires an active verified child relationship                 |
| `PATCH /school/self-service/parent/meetings/:bookingId`                     | Cancel own future meeting booking; authorization is rechecked server-side                                    |
| `GET \| POST /school/self-service/requests`                                 | Own service/profile-correction request history and request submission                                        |
| `GET /school/self-service/student/profile`                                  | Own identity and current enrollment summary                                                                  |
| `GET /school/self-service/employee/profile`                                 | Own identity and employment summary; excludes salary and bank data                                           |
| `GET /school/self-service/employee/tasks`                                   | Assigned employee task list                                                                                  |
| `PATCH /school/self-service/employee/tasks/:taskId`                         | Audited start/completion transition for an assigned task                                                     |
| `GET /school/self-service/employee/assets`                                  | Own assigned asset history without acquisition-cost fields                                                   |
| `GET /school/self-service/employee/attendance?month=YYYY-MM`                | Own monthly attendance                                                                                       |
| `GET \| POST /school/self-service/employee/leave`                           | Own leave history/options and application                                                                    |
| `GET /school/self-service/employee/payslips`                                | Own published payslip summary                                                                                |
| `GET /school/self-service/employee/payslips/:payslipId`                     | Authorized private payslip PDF                                                                               |
| `GET /school/self-service/employee/documents`                               | Own non-archived, ready private employee documents                                                           |
| `GET /school/self-service/employee/documents/:documentId`                   | Own private employee document attachment; identity rechecked                                                 |
| `POST /school/lms/assignments/:id/submit`                                   | Student text/draft/resubmission lifecycle through LMS validation                                             |

All private routes use the web session and server-side workspace context today. Browser-provided identity IDs are not accepted by these self-service endpoints. Existing LMS start/autosave/submit routes provide quiz attempts with server deadlines and attempt-scoped question authorization. A mobile token/session mechanism, OpenAPI schema, pagination standard, rate-limit policy specific to mobile, and device registration contract remain to be designed before native clients consume them. Payment orders are intentionally not enabled in this portal slice.
