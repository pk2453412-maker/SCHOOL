# Multi-School, Role, Child & Branch Switching Architecture

## Context Isolation Guarantees
- Users holding memberships across multiple schools or holding multiple roles within a school switch context via `WorkspaceSwitcher` and `/(workspace)/select`.
- **School / Branch Switching**: Calls `POST /api/v1/school/workspace/switch-school` or `switch-branch`. Under mobile `Authorization: Bearer` mode (`apps/web/src/app/api/v1/school/workspace/switch-school/route.ts` and `switch-branch/route.ts`), the server rotates and returns updated Bearer `accessToken` and `refreshToken` bound to the new membership/branch scope.
- **Session Switching**: Calls `POST /api/v1/school/workspace/switch-session` with `{ academicSessionId }`.
- **Atomic Client Cache Reset (`clearPrivateMobileQueryCache`)**: Whenever school, role, child, branch, or session changes:
  1. In-flight TanStack Query requests are cancelled (`mobileQueryClient.cancelQueries()`).
  2. Query cache is cleared (`mobileQueryClient.clear()`).
  3. `workspaceEpoch` increments in `useAuthStore` so mounted screen query keys isolate automatically.
  4. Account/user changes execute `purgeAllOtherUsersOperations()` and wipe SecureStore/safe cache/temporary downloaded files so stale or cross-tenant data cannot leak.
- **Server-Bounded Role & Child Guards**: `useAuthStore.setActiveRole` and `setSelectedChildId` validate against `bootstrap.workspaces.availableRoles` and verified `bootstrap.workspaces.identities.children`; APIs always re-verify server-side.
