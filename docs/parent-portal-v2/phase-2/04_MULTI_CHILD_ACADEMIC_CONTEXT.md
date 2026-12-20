# Phase 2 — Multi-Child Academic Context

- Every Phase 2 academic and communication view (`ParentTimetableView`, `ParentAttendanceView`, `ParentSubjectsView`, `ParentHomeworkView`, `ParentLearningView`, `ParentExaminationsView`, `ParentMessagesView`, `ParentDashboardView`) reads `activeChild` from `ParentContextProvider`.
- Switching children immediately:
  1. Removes cached React Query entries prefixed with `"parent"`.
  2. Aborts all in-flight `AbortController` requests in view `useEffect` cleanups.
  3. Clears previously loaded child data (`data: null`, `loading: true`) so no stale marks, timetable, fees, or messages from Child A appear under Child B.
  4. Updates sidebar navigation groups dynamically via `resolveParentNavigationGroups(activeChild)`.
- Per-child permission flags (`academics`, `attendance`, `fees`, `documents`, `notifications`) strictly gate both navigation items and rendered data/API requests.
