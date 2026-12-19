# Custom role permissions

- The backend bootstrap resolves role keys and explicit permission keys for custom roles; the mobile client does not elevate privileges.
- Route access is evaluated in `apps/mobile/src/navigation/route-policy.ts` using bootstrap capabilities and permission sets, not hardcoded role names alone.
- New department routes are gated by permissions:
  - `school.payroll.view`
  - `school.hr.view`
  - `school.website.view` / management permission
  - `school.finance.reports.view` or `school.analytics.finance.view`
  - admissions/manage permissions for enquiries.
- `tests/mobile-rbac-navigation-cache.test.ts` covers role-based navigation and cache isolation; `tests/mobile-phase6-departments.test.ts` covers new department gates.
- Account/school switching cleanup remains in the session/cache layer.

## Limitation

A live custom-role end-to-end proof on an isolated QA school was not executed because QA config files are absent. Permission refresh after a server-side role edit relies on existing bootstrap refresh; runtime verification is pending.
