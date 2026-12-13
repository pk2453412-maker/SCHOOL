# Global ERP Search Architecture

## Overview
`executeGlobalErpSearch` (`apps/web/src/server/search/search.service.ts`) powers both the `GlobalSearchDialog` (`Ctrl/Cmd+K`) and the `/portal/search` page cleanly via `GET /api/v1/school/search`.

## Allowlisted Search Adapter Registry
Arbitrary table or field searching is prohibited. Queries run strictly against `globalSearchProviderRegistry`:
- `navigation` & `settings`: filtered in-memory against accessible `erpModuleRegistry` items
- `branches`: filtered from `workspace.authorizedBranches`
- `users`: requires `users.view`, branch-scoped in single-branch mode
- `pages`: requires `school.website.view`
- `notices`: requires `school.cms.view`, branch-scoped
- `events`: requires `school.cms.view` or `school.calendar.view`, branch-scoped
- `admissions`: requires `school.admission_applications.view`, branch-scoped (`preferred_branch_id`), returns only reference number, applicant name, class, and status (never phone, tracking tokens, or private documents)
- `support`: requires `school.support.view_school` (tenant-scoped) or `school.support.view_own` (limited to `createdByUserId = actor.userId`)
- `billing`: requires school-wide `school.billing.view`
- Future planned adapters (`future_students`, `future_teachers`, `future_employees`): registered metadata only (`status: "PLANNED"`).

## Performance & Privacy Controls
- Client debounce (`220ms`) with `AbortController` request cancellation.
- Minimum `2` characters required before PostgreSQL indexed `ILIKE` lookups execute.
- Bounded result sizes (`<= 8` per group, `<= 30` total).
- Sliding-window rate limiter (`45` requests/minute per user+school key, `429 RATE_LIMITED`).
- Sensitive term rejection: queries matching password/secret/token/OTP/API-key/identity patterns return `sensitiveQueryBlocked: true` without querying or caching results.
- Client `sessionStorage` recent queries are strictly partitioned under `arclivo:recent-searches:${schoolId}`.
