# Multiple Children Workflow — Phase 5

1. Parent bootstrap supplies verified child identities and per-child academic/fee visibility flags.
2. `ChildSwitcher` shows the current child in a compact selector and opens a bottom sheet only when multiple linked children exist.
3. A selection is accepted only from the supplied linked-child list; `setSelectedChildId` increments `workspaceEpoch`.
4. Parent child-scoped GET requests include the selected student ID in the path/query and use a React Query `AbortSignal`.
5. Before changing child, the app cancels matching in-flight requests and removes the previous child's `parent-*` query cache. School-wide announcements are retained.
6. Screen queries are keyed by child ID and workspace epoch, so the next child’s screen is loaded in a separate cache context.

Evidence: `parent-child-query-cache.test.ts` verifies prior-child cache deletion, retention of notices/next-child records, and request abort; `mobile-ui-states.test.tsx` verifies the visible picker selects the requested linked child. These tests use local fixtures and a QueryClient. Cross-child server access and real notification behavior remain BLOCKED pending isolated Parent accounts and backend QA.
