# 08 — School Owner Permission & Tenant Isolation Matrix (Phase 02)

## Route Authorization (`route-policy.ts` & `guards.ts`)
- `/(owner)` requires:
  1. Authenticated session (`accessToken` + `bootstrap`).
  2. `bootstrap.workspaces.availableRoles` includes `"ADMIN"`.
  3. `roleKeys` contains `"SCHOOL_OWNER"` or `"OWNER"` or `"SCHOOL_ADMIN"`, **OR** `roleNames` contains `"SCHOOL OWNER"` or `"SCHOOL ADMIN"`.
- Fail-closed for `STUDENT`, `PARENT`, `TEACHER`, bare `EMPLOYEE`, `LIBRARIAN`, `PRINCIPAL` (without executive role), `ACCOUNTANT` (without executive role), and `HR_MANAGER` (without executive role).

## In-Screen Permission & Entitlement Checks
| Feature | Condition | Behavior When Denied/Absent |
| --- | --- | --- |
| Financial Overview & `/(owner)/finance` | `caps.canViewFinanceDashboard \|\| caps.canCollectFees` | Home hides financial section; Finance tab renders `PermissionDeniedState` |
| Collect Fee shortcut | `caps.canCollectFees` | Hidden |
| Expense Approvals shortcut | `caps.canManageExpenses` | Hidden |
| Approvals shortcut | `caps.canViewApprovals` | Hidden |
| Admissions shortcut | `caps.canViewAdmissions` | Hidden |
| Announcements shortcut | `caps.canViewNotices` | Hidden |
| Academics / People / Exams / Campus Ops / Calendar in `More` | Corresponding `caps.canView*` / `caps.canUseOperationsDesk` | Hidden |
| Saved Reports row | `caps.canViewReports` | Hidden |
| `My Workspace` section in `More` | `Boolean(bootstrap.workspaces.identities.employee)` | Hidden (never assumes an owner is also an employee) |
| Server-side billing/activity/insights | Enforced by backend (`school.billing.view`, `school.activity.view` / `audit_logs.view`, `school.analytics.view`) | Renders `ApiQueryErrorState` cleanly on 403 |

## Multi-Tenant & Multi-Branch Cache Isolation
Every React Query key in `owner-api.ts` includes `schoolId` and `workspaceEpoch` (and `branchId` / `sessionId` where branch- or session-scoped). `useAuthStore` resets state and bumps `workspaceEpoch` on tenant/role switches and secure logout.
