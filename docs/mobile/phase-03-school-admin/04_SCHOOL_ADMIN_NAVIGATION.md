# 04 — School Admin Navigation Architecture (Phase 03)

## Guard & Precedence
- `SCHOOL_ADMIN` routes to `/(admin)` via `homeRouteForRole()` (`apps/mobile/src/features/workspace/role-routes.ts`).
- `route-policy.ts` authorizes `/(admin)`, `/(admin)/manage`, `/(admin)/more`, `/(admin)/role-workspace`, plus capability-gated `people`, `approvals`, `reports`, and `operations`.
- Dual-role `SCHOOL_ADMIN + SCHOOL_OWNER` retains `/(admin)` precedence.
- `STUDENT`, `PARENT`, `TEACHER`, and `PRINCIPAL` (without executive role) are blocked from `/(admin)/manage`.

## Primary 5 Bottom Tabs (EN + HI)
| Tab | File | English | Hindi | Contents |
| --- | --- | --- | --- | --- |
| `index` | `app/(admin)/index.tsx` | Home | होम | School branding, branch/session bar, KPIs, Quick Actions, Action Required, Attendance Summary, Today's Schedule, Recent Activity, Announcements |
| `people` | `app/(admin)/people.tsx` | People | लोग | Searchable paginated Students / Employees / Guardians directories, Teachers filter, quick chips (Add Student, Admissions, Enquiries, Add Employee, Promotions, ID Cards) |
| `manage` | `app/(admin)/manage.tsx` | Manage | प्रबंधन | Academics, Attendance, Student Lifecycle, Documents, Staff/Departments, Bulk Import/Export |
| `approvals` | `app/(admin)/approvals.tsx` | Approvals | स्वीकृतियाँ | Unified Leave, Attendance Corrections & Admission/Operational Tasks (`ApprovalsWorkspaceScreen mode="ADMIN"`) |
| `more` | `app/(admin)/more.tsx` | More | अधिक | Phase 3 Reports, Bulk Import/Export, Universal Search, Calendar, Scanner, Role Workspaces, **Phase 4 Modules (preserved)**, Communication, conditional `My Workspace`, Account & Session |

## Hidden Routes (`href: null`)
- `/(admin)/reports`
- `/(admin)/operations`
- `/(admin)/role-workspace`

## Connected Leadership & HR Routes Used
- Students: `create`, `[id]`, `promotions`, `import-export`
- Guardians: `guardians/index` (with linked-children detail sheet)
- Admissions: `admissions/index`, `admissions/[id]`, `admissions/enquiries`
- Academics: `sessions`, `classes`, `subjects`, `allocations`, `timetable`, `substitutes`, `workload`, `homework-plans`
- Attendance & Calendar: `attendance/index`, `calendar`
- Documents: `documents/index` (Student ID cards + revoke + Certificates approve/issue)
- Reused HR desk (permission-gated): `/(hr)/add-employee`, `/(hr)/documents`, `/(hr)/document-issue`, `/(hr)/departments`, `/(hr)/lifecycle`
