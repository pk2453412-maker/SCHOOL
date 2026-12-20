# Parent Portal — Reconciled Navigation Matrix (Phase 1 + Phase 2)

| Group | Key | Label | Route | Permission Gate | Phase |
|---|---|---|---|---|---|
| Workspace | `dashboard` | Dashboard | `/portal/parent` | Always | 1 |
| Workspace | `children` | My Children | `/portal/parent/children` | Always | 1 |
| Workspace | `calendar` | Calendar | `/portal/parent/calendar` | Always | 1 |
| Workspace | `notifications` | Notifications | `/portal/account/notifications` | Always | 1 |
| Academics | `timetable` | Timetable | `/portal/parent/timetable` | `academics` | 2 |
| Academics | `attendance` | Attendance | `/portal/parent/attendance` | `attendance` | 1/2 |
| Academics | `subjects` | Subjects & Syllabus | `/portal/parent/subjects` | `academics` | 2 |
| Academics | `homework` | Homework & Assignments | `/portal/parent/homework` | `academics` | 2 |
| Academics | `learning` | Learning Resources | `/portal/parent/learning` | `academics` | 2 |
| Academics | `examinations` | Examinations & Results | `/portal/parent/examinations` | `academics` | 2 |
| School Services | `fees` | Fees & Dues | `/portal/parent/fees` | `fees` | Existing (Phase 3 polish) |
| School Services | `payments` | Payments & Receipts | `/portal/parent/payments` | `fees` | Existing (Phase 3 polish) |
| School Services | `leave` | Leave Requests | `/portal/parent/leave` | `attendance` | Existing (Phase 3 polish) |
| School Services | `documents` | Documents | `/portal/parent/documents` | `documents` | Existing (Phase 3 polish) |
| School Services | `requests` | My Requests | `/portal/account/requests` | Always | Existing (Phase 3 polish) |
| Communication | `messages` | Teacher Communication | `/portal/parent/messages` | `academics` | 2 |
| Communication | `meetings` | Parent-Teacher Meetings | `/portal/parent/meetings` | `academics` | 1/2 |
| Communication | `announcements` | School Announcements | `/portal/parent/announcements` | `notifications` | 2 |
| Account | `profile` | My Profile | `/portal/parent/profile` | Always | 1 |
| Account | `settings` | Settings | `/portal/parent/settings` | Always | 1 |
| Account | `help` | Help & Support | `/portal/parent/help` | Always | 1 |

## Removed Administrative Navigation (Parent Experience Only)
Setup progress, school profile completion, branding settings, branch management, staff/user/role management, billing, subscriptions, website builder, domain management, and audit logs are completely excluded from `ALL_PARENT_NAV_GROUPS` and blocked at server authorization layers. Administrative portals remain completely untouched.
