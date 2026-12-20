# Phase 1 — Multi-Child Context & Authorization

- Server resolution: `resolveParentShellContext()` (`apps/web/src/server/workspace/parent-navigation.service.ts`) queries `guardianAccountLink` (`status: "ACTIVE"`) and verified `studentGuardianRelationship` records (`status: "ACTIVE"`, `verifiedAt: { not: null }`, `take: 20`).
- Never assumes shared surnames, never creates relationships automatically, never falls back to the first school student.
- Client persistence: `localStorage` key `arclivo.parent.activeChildId:${schoolId}` is strictly validated against the server-returned authorized `children` array on restore.
- Cache isolation: `setActiveChildId()` immediately removes React Query entries prefixed with `"parent"` and every view aborts in-flight `AbortController` requests on child switch so stale data from the previous child never flashes.
- No linked child: displays an honest explanation with direct links to `/portal/account/requests` and `/portal/parent/help`.
