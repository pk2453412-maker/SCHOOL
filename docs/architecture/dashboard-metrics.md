# Dashboard Metrics Service & Timezone-Aware Date Filtering

## `MetricResult` Contract
All metric providers return a serializable discriminated union (`apps/web/src/server/dashboard/dashboard.service.ts`):
- `AVAILABLE`: `{ value, displayValue, subtitle, definition, calculatedAt, dateFilterApplied, chartData?, items?, meta? }`
- `UNAVAILABLE`: `{ reason, definition, calculatedAt }` (used for planned widgets, disabled website analytics, missing subscription/session, or empty branch assignment — **never** masquerading as `0`)
- `ERROR`: sanitized error message without stack traces

## Query Execution & Security
- Executed inside `withTenantTransaction` passing verified `schoolId`, `branchId`, `academicSessionId`, `actorId`, and `actorMembershipId` so PostgreSQL RLS validates tenant ownership at the transaction boundary.
- Independent widget providers execute concurrently (`Promise.all`) after permission verification.
- Sensitive values never reach the browser when a user lacks permission (filtered on the server, never CSS-hidden).

## Date Filter Behavior (`resolveDashboardDateRange`)
- Supported ranges: `today`, `yesterday`, `this_week`, `this_month`, `previous_month`, `current_session`, and `custom`.
- Day boundaries are computed using the resolved school or branch IANA `timezone` (`Intl.DateTimeFormat`).
- Custom ranges exceeding `366` days fall back cleanly to bounded `this_month` queries to prevent table-scan DoS.
- Point-in-time state metrics (`subscription.plan_overview`, `subscription.storage_usage`, `school.branch_count`, `school.profile_overview`, `setup.school_checklist`) set `supportsDateFilter: false` and ignore date filters intentionally.
