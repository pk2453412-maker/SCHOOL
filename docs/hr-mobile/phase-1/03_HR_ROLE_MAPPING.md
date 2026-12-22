# 03 — HR Role Mapping & Route Authorization

- Helper: `isHrBootstrap()` in `apps/mobile/src/features/workspace/role-routes.ts`.
- Matches HR-only profiles (`HR_MANAGER`, `HR`, `HR_ADMIN`, `HR_EXECUTIVE`, `HR_OFFICER` by key or display name).
- Excludes broader executives (`SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, `PRINCIPAL`, `VICE_PRINCIPAL`, `ACCOUNTANT`) so multi-role accounts preserve their primary workspace (`/(admin)`, `/(principal)`, `/(accountant)`).
- Routes both `ADMIN` and `EMPLOYEE` workspace families for HR-only profiles straight to **`/(hr)`**.
- `WorkspaceRouteGuard group="HR"` in `apps/mobile/src/navigation/guards.ts` and `isRouteAuthorizedForSession` in `apps/mobile/src/navigation/route-policy.ts` strictly block `STUDENT`, `PARENT`, `TEACHER`, and unpermitted sessions.
- `SCHOOL_ROLE_CAPABILITY_MATRIX.HR_MANAGER.authorizedDashboard` updated to `"/(hr)"` in `apps/mobile/src/permissions/role-capabilities.ts`.
