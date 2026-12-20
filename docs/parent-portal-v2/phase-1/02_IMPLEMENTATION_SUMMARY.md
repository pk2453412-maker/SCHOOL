# Phase 1 — Implementation Summary ("My Child's School Journey")

## Shell, Theme, and Context
- `apps/web/src/features/parent-portal/parent-portal.css` (scoped `.parent-theme` calm teal light/dark tokens, imported in `apps/web/src/styles/globals.css`)
- `apps/web/src/features/parent-portal/parent-portal-config.ts` (`isParentOnlyActor`, `ALL_PARENT_NAV_GROUPS`, `resolveParentNavigationGroups`, `isParentNavItemActive`, `resolveParentPageTitle`, `PARENT_HINDI_LABELS`, greeting & formatting helpers)
- `apps/web/src/server/workspace/parent-navigation.service.ts` (`resolveParentShellContext()` resolving active `guardianAccountLink` + verified `studentGuardianRelationship` children)
- `apps/web/src/features/parent-portal/ParentContextProvider.tsx` (multi-child context, `localStorage` persistence strictly validated against authorized children, clears `parent*` React Query cache on switch)
- `apps/web/src/features/parent-portal/ChildSwitcher.tsx` (single-child static badge + multi-child accessible listbox dropdown)
- `apps/web/src/features/parent-portal/ParentPrimitives.tsx` (`useParentT`, `ParentPageHeader`, `ParentMetric`, `ParentStatusIndicator`, `ParentSection`, `ParentSkeleton`, `ParentEmptyState`, `ParentErrorState`)
- `apps/web/src/features/parent-portal/ParentSidebar.tsx`, `ParentHeader.tsx`, `ParentPortalShell.tsx`, `ParentPortalRouteAdapter.tsx`

## Routing Fixes (Minimal Shared Edits)
- `apps/web/src/features/dashboard-widgets/dashboard-presets.ts` — `PARENT` preset updated to `"Parent Family Workspace"`, removed `school.profile_overview`.
- `apps/web/src/app/(portal)/portal/page.tsx` — redirects `isParentOnlyActor()` to `/portal/parent` while preserving `isStudentOnlyActor()` → `/portal/student`.
- `apps/web/src/app/(portal)/layout.tsx` — wraps parent-only actors in `ParentPortalRouteAdapter`.
- `apps/web/src/app/(self-service)/layout.tsx` & `apps/web/src/features/self-service/SelfServiceRouteShell.tsx` — routes parent pages and parent-only account routes into `ParentPortalShell`.

## New Phase 1 Pages
- `/portal/parent` (`ParentDashboardView.tsx`)
- `/portal/parent/children` (`ParentChildrenView.tsx`)
- `/portal/parent/calendar` (`ParentCalendarView.tsx`)
- `/portal/parent/profile` (`ParentProfileView.tsx`)
- `/portal/parent/settings` (`ParentSettingsView.tsx`)
- `/portal/parent/help` (`ParentHelpView.tsx`)
