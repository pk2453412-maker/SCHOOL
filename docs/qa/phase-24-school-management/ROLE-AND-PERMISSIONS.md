# Phase 24 — School Owner Role & Permissions Analysis

**Scope:** `packages/permissions/src/registry/role-registry.ts` (`SCHOOL_OWNER`), `apps/mobile/src/navigation/route-policy.ts`, `apps/web/src/server/school/school-erp.service.ts`, and `apps/mobile/app/(owner)/more.tsx`.

---

## 1. Role Authority vs Company SaaS Isolation

- **School & Multi-Branch Governance Granted to `SCHOOL_OWNER`:**
  - `school.view`, `school.update`, `branches.view`, `branches.create`, `branches.update`, `branches.manage`
  - `school.workspace.switch_school`, `school.workspace.switch_branch`, `school.workspace.view_all_branches`, `school.workspace.view_historical_sessions`
  - `school.billing.view`, `pay`, `renew`, `change_plan`, `download_invoice`, `manage_profile` (school-tenant billing only)
  - `school.activity.view`, `audit_logs.view`, `reports.view`
  - Full school-scope (`SCHOOL`) grants across academics, admissions, students, HR/payroll, finance, hostel, library, transport, and CMS/website.
- **Company SaaS / Platform Isolation Enforced:**
  - `SCHOOL_OWNER` holds **zero `platform.*` permissions** (`platform.schools.manage`, `platform.billing.payments.approve`, `platform.configuration.manage`, `platform.system.health` are strictly withheld).
- **Verified Runtime Permission Gates:**
  - `getSchoolActivityTimeline()` filters out `billing`/`subscription` entries unless `school.billing.view` is granted, filters admissions entries unless admissions view is granted, and restricts queries to branch scope under `SINGLE_BRANCH` mode (`tests/qa/phase24-owner-backend.test.ts` `2/2 PASS`).
  - `OwnerMoreScreen` gates `Employees & HR`, `Payroll`, `School Website`, `Activity History`, and `Subscription & Plan` rows behind explicit permission checks (`apps/mobile/tests/phase24-owner-enhancements.test.tsx`).
