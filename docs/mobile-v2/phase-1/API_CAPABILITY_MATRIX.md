# Mobile Backend API Capability Matrix (Phase 1)

All mobile requests pass through `mobileApi` (`apps/mobile/src/api/session-client.ts`) with `X-Api-Version: 1.0`, relative `/api/*` validation, bearer access token, `X-Request-Id` correlation header, and Zod envelope parsing (`{ data, error }`).

| Domain / Feature | Mobile Screen(s) | Supported Role(s) | Backend Route | Method | Auth / Permission | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Health probe | `dev-diagnostics` | Public / Dev | `/api/health` | GET | Public | Verified (`200`) |
| School discovery | `school-select` | Public | `/api/auth/discover` | POST | Public (`schoolCode` normalized) | Verified (`200`/`404`) |
| Public mobile config | `app/index`, `(workspace)/*` | Public | `/api/v1/mobile/config` | GET | Public (`platform`, `channel`, `version`) | Implemented |
| Password login | `login` | All school roles | `/api/v1/mobile/auth/login` | POST | Public credential verify | Verified (`200`, 9 roles) |
| Two-factor verify | `two-factor` | MFA-enabled accounts | `/api/v1/mobile/auth/two-factor` | POST | Challenge token + code | Implemented |
| Token refresh rotation | `session-client` | Authenticated | `/api/v1/mobile/auth/refresh` | POST | Valid refresh token + `deviceKeyId` | Verified (`200`/`401`) |
| Session logout | `more`, `settings`, `security` | Authenticated | `/api/v1/mobile/auth/logout` | POST | Bearer session | Verified (`200`/`401` after) |
| Invitation activation | `activate` | Invited users | `/api/v1/mobile/auth/accept-invitation` | POST | School code + invite token | Implemented |
| Password recovery | `forgot-password` | All school roles | `/api/v1/mobile/auth/recovery/{request,confirm}` | POST | Email / OTP verification | Implemented |
| Bootstrap & identity | Root / Workspace init | Authenticated | `/api/v1/mobile/me` | GET | Bearer token | Verified (`200`) |
| Workspaces switcher | `(workspace)/select` | Multi-role / school users | `/api/v1/mobile/workspaces`, `/api/v1/school/workspace/switch-{school,branch,session}` | GET / POST | Active membership scope | Implemented |
| Active sessions | `security` | Authenticated | `/api/v1/school/settings/security/sessions` | GET / DELETE | Own user sessions | Implemented |
| Admin dashboard | `(admin)/index` | ADMIN, PRINCIPAL, HR, ACCOUNTANT | `/api/v1/mobile/dashboards/admin` | GET | `school.dashboard.view` | Verified (`200`) |
| Student directory | `(admin)/people` | ADMIN, PRINCIPAL, ADMISSION | `/api/v1/school/students` | GET | `students.view` (paginated) | Verified (`200`) |
| Employee directory | `(admin)/people` | ADMIN, PRINCIPAL, HR_MANAGER | `/api/v1/school/employees` | GET | `hr.employees.view` | Verified (`200`) |
| Leave approvals | `(admin)/approvals` | ADMIN, PRINCIPAL, HR_MANAGER | `/api/v1/school/leave/applications`, `.../decide` | GET / POST | `leave.view`, `leave.approve` | Verified (`200`) |
| Attendance corrections | `(admin)/approvals` | ADMIN, PRINCIPAL | `/api/v1/school/attendance/corrections`, `.../decide` | GET / POST | `attendance.view`, `attendance.approve` | Verified (`200`) |
| Reports catalog & run | `(admin)/reports` | ADMIN, PRINCIPAL, ACCOUNTANT, EXAM_CTRL | `/api/v1/school/reports`, `.../templates`, `.../[id]/execute` | GET / POST | `school.reports.view`, `school.reports.execute` | Verified (`200`) |
| Student dashboard & self-service | `(student)/*` | STUDENT | `/api/v1/mobile/dashboards/student`, `/api/v1/school/self-service/student/{profile,timetable,attendance,homework,quizzes,results,report-cards,documents}` | GET | Verified student identity | Verified (`200`) |
| Student campus overview | `(student)/campus` | STUDENT | `/api/v1/mobile/student/campus` | GET | Verified student identity | Implemented |
| LMS courses, assignments, quizzes | `(student)/*`, `(teacher)/*` | STUDENT, TEACHER | `/api/v1/school/lms/{courses,lessons,materials,assignments,submissions,quizzes,quiz-attempts}` | GET / POST | Enrollment / class assignment scope | Implemented |
| Parent dashboard & self-service | `(parent)/*` | PARENT | `/api/v1/mobile/dashboards/parent`, `/api/v1/school/self-service/parent/{attendance,homework,results,leave,meetings,documents}` | GET / POST / DELETE | Verified guardian `studentId` permissions | Verified (`200`) |
| Fee ledger & checkout | `(parent)/fees`, `payment-return` | PARENT (fee perm) | `/api/v1/school/fees/students/[id]/ledger`, `.../receipts/[id]/pdf`, `/api/v1/school/payments/{checkout,verify}` | GET / POST | Guardian `can_access_fees` | Implemented |
| Communication inbox | `(parent)/messages` | Authorized roles | `/api/v1/school/communication/{announcements,inbox}` | GET | School communication policy | Implemented |
| Teacher dashboard & ops | `(teacher)/*` | TEACHER, CLASS_TEACHER | `/api/v1/mobile/dashboards/teacher`, `/api/v1/school/attendance/students*`, `/api/v1/school/self-service/teacher/{lesson-plans,marks/*,meetings}` | GET / POST / PATCH | Teacher class/subject assignment scope | Verified (`200`) |
| Employee dashboard & self-service | `(employee)/*` | EMPLOYEE & operational staff | `/api/v1/mobile/dashboards/employee`, `/api/v1/school/self-service/employee/{profile,attendance,leave,tasks,payslips,documents,assets}`, `/api/v1/school/attendance/employees/punch` | GET / POST / PATCH | Verified own employee record | Verified (`200`) |
| Operational desks & QR | `(admin)/operations`, `(shared)/scanner` | LIBRARIAN, TRANSPORT, HOSTEL, INVENTORY, RECEPTION | `/api/v1/school/{library/books,library/loans/return-by-barcode,transport/trips,hostel/gate-passes,inventory/balances}`, `/api/v1/mobile/qr/verify` | GET / POST | Operational role flag + school scope | Implemented |
| Notifications & push registration | `(shared)/notifications`, `notification-preferences` | Authenticated | `/api/v1/me/notifications`, `/api/v1/school/notifications/{read-all,preferences,[id]/read}`, `/api/v1/mobile/push/{register,unregister}` | GET / POST / PATCH | Authenticated session | Implemented |
| Offline sync & diagnostics | `(shared)/offline-queue`, `dev-diagnostics` | Authenticated | `/api/v1/mobile/sync`, `/api/v1/mobile/diagnostics` | POST | Authenticated idempotent sync | Implemented |
| Service requests | `(shared)/requests` | Authenticated | `/api/v1/school/self-service/requests` | GET / POST | Self-service user scope | Implemented |
