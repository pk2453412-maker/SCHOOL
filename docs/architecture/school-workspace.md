# School Workspace Context & Multi-School Switching

## Authoritative Context Resolution
`resolveSchoolWorkspaceContext` (`apps/web/src/server/workspace/workspace.service.ts`) resolves `SchoolWorkspaceContext` strictly on the server inside `withTenantTransaction` from the verified `AuthSession` cookie (`getVerifiedSchoolActor`).

Fields resolved server-side:
- `userId`, `schoolId`, `membershipId`
- `branchId`, `branchScopeMode` (`SINGLE_BRANCH` | `ALL_AUTHORIZED`), `authorizedBranchIds`
- `academicSessionId` (per-user viewing selection from `user_workspace_preferences`)
- `roleIds`, `roleKeys`, `roleNames`, `permissions`, `schoolWidePermissions`, `hasSchoolWideAccess`, `policyVersion`
- `enabledFeatures` (computed by `getSchoolFeatureEntitlements` merging `FeatureDefinition`, active `SchoolSubscription` plan limits/features, and `SchoolFeatureOverride`)
- `timezone`, `locale`, `currency` (from branch timezone -> `SchoolSettings.settings.regional`)

## School Branding Safety
- Only `PUBLIC`, `ACTIVE` assets with category `BRANDING` or `WEBSITE` belonging to the school's `schoolId` are surfaced via `/api/v1/school/branding/logo?assetId=<uuid>`.
- Internal storage paths (`storageKey`), registration numbers/files, and public website CSS themes never affect ERP shell styling.
- When no logo asset is selected, `SchoolBranding` renders a safe initials monogram (`buildInitialsMonogram`).

## Multi-School Switching (`POST /api/v1/school/workspace/switch-school`)
1. Validates an active authenticated user session.
2. Calls `switchActiveSchoolWorkspace` (`@arclivo/auth`), confirming an `ACTIVE` `SchoolMembership` inside an `ACTIVE` or `TRIAL` target school (audit-logging rejections on invalid/unauthorized school IDs).
3. Revokes the prior `AuthSession` (`school_workspace_switch`), selects the primary/first authorized branch in the target school, and issues fresh rotated `arclivo_session` and refresh cookies.
4. Invalidates Redis dashboard cache (`invalidateDashboardCacheForSchool`) and clears client TanStack Query caches (`queryClient.clear()`) before hard-navigating to `/portal`.
