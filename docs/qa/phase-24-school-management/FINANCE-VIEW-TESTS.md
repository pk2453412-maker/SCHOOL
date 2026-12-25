# Phase 24 — Executive Finance & Billing View Tests

**Scope:** `OwnerFinanceScreen`, `OwnerSubscriptionScreen`, `formatOwnerMoney`, `computeSafePctChange`, `getSchoolActivityTimeline` billing redaction, and `SCHOOL_OWNER` SaaS billing separation.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **OW-FIN-01** | Deterministic multi-branch BigInt money addition & percentage safety | Combines `12_000_000n + 8_000_000n + 5_000_000n = ₹2,50,000`; `computeSafePctChange(250000, 0)` safely returns `null` (no `NaN`/`Infinity`) | `apps/mobile/tests/phase02-school-owner.test.tsx` | **PASS** |
| **OW-FIN-02** | Finance Statements tab (`Total Income`, `Expenses`, `Net Position`, `Cash`, `Bank`) | Parses backend finance statement totals (`₹3,00,000` income) & renders overdue invoice drilldown | `apps/mobile/tests/phase02-school-owner.test.tsx` | **PASS** |
| **OW-FIN-03** | School billing/subscription overview vs company SaaS platform separation | `OwnerSubscriptionScreen` renders read-only plan (`School Cloud Pro`, `ACTIVE`, `2027-03-31`) & enabled modules; `SCHOOL_OWNER` holds `0` `platform.*` SaaS permissions | `apps/mobile/tests/phase02-school-owner.test.tsx`, `tests/qa/phase24-owner-backend.test.ts` | **PASS** |
| **OW-FIN-04** | Activity timeline redaction without `school.billing.view` | `getSchoolActivityTimeline()` omits `school_subscription` logs when `school.billing.view` is absent and returns them when present | `tests/qa/phase24-owner-backend.test.ts` (`2/2 PASS`) | **PASS** |
| **OW-FIN-05** | Live PostgreSQL finance ledger reconciliation against Accountant collections | Live SQL query execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
