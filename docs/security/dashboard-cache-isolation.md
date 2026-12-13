# Dashboard & Workspace Cache Isolation

## Cache Key Construction (`@arclivo/cache`)
All cached dashboard metric entries use `dashboardCacheKey`:

```text
arclivo:<env>:dashboard:<schoolId>:v<configVersion>:<branchScope>:<academicSessionId>:<dateRangeKey>:<permissionScopeHash>:<metricKey>
```

### Multi-Dimensional Isolation Guarantees
1. **Environment Partition**: `development | test | production` prevents environment cross-contamination.
2. **Tenant Partition**: Lowercase UUID `schoolId` ensures absolute key separation across schools.
3. **Branch Scope Partition**: Uses active `branchId` UUID or `"all"`.
4. **Permission & Authorized Branch Hash (`permissionScopeHash`)**: SHA-256 digest of sorted `permissions`, `schoolWidePermissions`, `authorizedBranchIds`, `enabledFeatures`, and `policyVersion`. Even within `"all"` branch mode, two users with different branch assignments or permissions never share cache entries.
5. **Academic Session & Date Range Partition**: Separates historical vs current session metrics and keeps `supportsDateFilter: false` metrics pinned to `"current"`.

## Cache Invalidation & Workspace Switching
- **Server invalidation**: `invalidateDashboardCacheForSchool(schoolId)` scans and deletes only `arclivo:<env>:dashboard:<schoolId>:*` keys after workspace switches, branch changes, session switches, school profile edits, branch creations, or user invitations.
- **Client cache reset**: `WorkspaceSwitcher`, `BranchSwitcher`, `AcademicSessionSwitcher`, and `MobilePortalNavigation` call `queryClient.clear()` prior to reloading/refreshing, and `sessionStorage` search history is segregated per `schoolId`.
- **Fail-open security invariant**: Authorization decisions and RBAC checks never depend on cached metrics; metrics are only looked up after `resolveSchoolWorkspaceContext` succeeds live against PostgreSQL.
