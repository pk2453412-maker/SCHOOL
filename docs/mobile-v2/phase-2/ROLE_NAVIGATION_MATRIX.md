# Role Navigation Matrix (Phase 2)

Every primary workspace exposes **4 or 5** bottom navigation tabs tailored to daily usage; secondary modules are organized in role-specific `More` or `Profile` menus and protected by `<WorkspaceRouteGuard>`.

## Tab Bar Configurations by Workspace Family
| Role Workspace | Tab Layout File | Bottom Tabs (Exact Order & Labels) | Hidden Stack / Secondary Routes (`href: null`) |
| --- | --- | --- | --- |
| **School Admin / Principal / Dept Heads** | `app/(admin)/_layout.tsx` | 1. **Home** (`index`)<br>2. **People** (`people`, gated by `canViewPeople`)<br>3. **Tasks** (`approvals`, gated by `canViewApprovals`)<br>4. **Reports** (`reports`, gated by `canViewReports`)<br>5. **More** (`more`) | `operations` |
| **Student** | `app/(student)/_layout.tsx` | 1. **Home** (`index`)<br>2. **Classes** (`learning`)<br>3. **Tasks** (`homework`)<br>4. **Profile** (`profile`) | `calendar`, `results`, `more`, `homework/[id]`, `quizzes`, `quiz/[id]`, `courses/[id]`, `attendance`, `campus`, `documents` |
| **Parent / Guardian** | `app/(parent)/_layout.tsx` | 1. **Home** (`index`)<br>2. **Academics** (`academics`)<br>3. **Fees** (`fees`)<br>4. **More** (`more`) | `messages`, `leave`, `meetings`, `payment-return`, `transport-hostel`, `documents` |
| **Teacher / Class Teacher** | `app/(teacher)/_layout.tsx` | 1. **Home** (`index`)<br>2. **Classes** (`classes`)<br>3. **Attendance** (`attendance`)<br>4. **Tasks** (`homework`)<br>5. **More** (`more`) | `homework-create`, `submission-review`, `marks`, `lesson-plans`, `meetings` |
| **Employee / Campus Ops Staff** | `app/(employee)/_layout.tsx` | 1. **Home** (`index`)<br>2. **Attendance** (`attendance`)<br>3. **Requests** (`leave`)<br>4. **Profile** (`profile`) | `tasks`, `more`, `payslips`, `documents`, `assets` |

## Shared Stack Navigation (`app/(shared)/_layout.tsx` & `app/(auth)/_layout.tsx` & `app/(workspace)/_layout.tsx`)
- **Auth Flow**: `school-select` -> `login` -> optional `two-factor` / `forgot-password` / `activate`.
- **Workspace & System Flows**: `select`, `maintenance`, `force-update`, `notifications`, `notification-preferences`, `settings`, `security`, `requests`, `scanner`, `document-viewer`, `offline-queue`, and dev-only `dev-diagnostics`.
- **Notice**: `dev-diagnostics` explicitly redirects to `/(shared)/settings` unless `__DEV__ || appEnv === "development" || appEnv === "test"`.
