# Branch & Academic Session Context

## Authorized Branch Switching (`POST /api/v1/school/workspace/switch-branch`)
- Requires active `AuthSession`, `school.workspace.switch_branch` permission, and either:
  - Target `branchId` present in the user's `authorizedBranches` (verified active `BranchMembership` for non-school-wide users), or
  - `branchId: null` (`"All authorized branches"`) only when `canViewAllBranches` is true (`school.workspace.view_all_branches` / school-wide access, or multiple assigned branches within assigned subset).
- `"All authorized branches"` never grants school-wide visibility to restricted branch admins; SQL queries on branch-scoped tables filter strictly by `branch_id = ANY(authorizedBranchIds)` when `!hasSchoolWideAccess`.
- Switching branches rotates the server-side `AuthSession` cookie (`switchActiveSchoolBranch`) and writes an audit event (`workspace.branch.switched` or `workspace.branch.switch_rejected`).

## Per-User Academic Session Viewing (`POST /api/v1/school/workspace/switch-session`)
- Users view academic sessions via personal preference stored in `user_workspace_preferences.selected_academic_session_id`.
- Switching viewing session **never** updates global `AcademicSession.isCurrent`.
- Selecting historical (`COMPLETED`, `ARCHIVED`) or locked sessions requires `school.workspace.view_historical_sessions`; unauthorized attempts return `403 FORBIDDEN` and audit-log `workspace.session.switch_rejected`.
- When viewing a non-current or locked session, `SchoolPortalLayout` renders a clear historical/locked viewing indicator banner.
