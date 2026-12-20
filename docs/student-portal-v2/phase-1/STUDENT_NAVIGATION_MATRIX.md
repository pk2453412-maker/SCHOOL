# Student Navigation Matrix

## Dedicated Student Portal 2.0 Sidebar

| Group | Item | Route | Status | Visibility Rule |
| --- | --- | --- | --- | --- |
| Workspace | Dashboard | `/portal/student` | Redesigned | Always visible |
| Workspace | Calendar | `/portal/student/calendar` | New (real APIs) | Always visible |
| Workspace | Notifications | `/portal/account/notifications` | Restyled under Student shell | Always visible |
| Academics | Timetable | `/portal/student/timetable` | Redesigned | Always visible |
| Academics | My Subjects | `/portal/student/subjects` | New (real API) | Always visible |
| Academics | Homework & Assignments | `/portal/student/homework` | Redesigned | Always visible |
| Academics | Learning Resources | `/portal/student/learning` | Redesigned | Always visible |
| Academics | Examinations | `/portal/student/examinations` | New (real API) | Always visible |
| Academics | Results & Report Cards | `/portal/student/results` | Redesigned | Always visible |
| Academics | Attendance | `/portal/student/attendance` | Redesigned | Always visible |
| Student Services | Fees & Receipts | `/portal/student/fees` | New (policy-gated) | Only if `fees.view` or `school.fees.view` |
| Student Services | Library | `/portal/student/library` | New (conditional) | Only if active `libraryMember` |
| Student Services | Transport | `/portal/student/transport` | New (conditional) | Only if active `studentTransportAllocation` |
| Student Services | Hostel | `/portal/student/hostel` | New (conditional) | Only if active `hostelAllocation` |
| Student Services | My Documents | `/portal/student/documents` | Redesigned + Digital ID tab | Always visible |
| Student Services | My Requests | `/portal/account/requests` | Restyled under Student shell | Always visible |
| Account | My Profile | `/portal/student/profile` | Redesigned | Always visible |
| Account | Settings | `/portal/student/settings` | New consolidated page | Always visible |
| Account | Help & Support | `/portal/student/help` | New student FAQ & support page | Always visible |

Additionally reachable from Examinations: **Online Quizzes** (`/portal/student/quizzes`).
