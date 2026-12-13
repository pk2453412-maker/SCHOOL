# Financial Management Architecture (Phase 21)

## 1. Centralized School Finance Engine

Arclivo School Cloud maintains one centralized, strictly multi-tenant financial architecture inside the shared PostgreSQL database (`packages/database/prisma/schema.prisma`) and modular TypeScript domain packages (`@arclivo/finance`, `@arclivo/payroll`, `apps/web/src/server/finance/*`, and `apps/web/src/server/payroll/*`).

### Permanent Boundary Separation
- **School Finance vs. ArclivoLabs SaaS Billing**: School fee collections, non-fee school income, school bank accounts, expenses, and employee payroll tables are completely separate from Phase 08 SaaS subscription `billing_*` tables (`BillingInvoice`, `BillingPayment`, etc.). Student fee collections never credit platform SaaS revenue.
- **Database Isolation**: Every financial table stores a mandatory `schoolId` (`school_id`) UUID, uses composite `[id, schoolId]` foreign keys with `ON DELETE RESTRICT`, and enforces PostgreSQL Row-Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`) scoped to `current_setting('app.current_school_id', true)::uuid`.

## 2. Monetary Arithmetic Standard

- Authoritative calculations store values in integer minor units (`BigInt`, matching PostgreSQL `BIGINT` minor unit columns such as paise for `INR`).
- `@arclivo/finance/money` provides deterministic integer parsing (`parseMinorUnits`), rounding (`multiplyRatioRoundHalfUp`, `allocateWeightedProportionally`), and currency formatting (`formatMinorUnits`).
- JavaScript `Number` floating-point arithmetic is never used for authoritative ledger totals, tax computations, installment splits, or disbursements.
- Default accounting currency is `INR` (`SchoolFinanceSettings.currency`). Multi-currency mixing within a school's general ledger is blocked unless conversion policies are configured.

## 3. Package & Service Layout

```text
packages/finance/src/     -> Pure monetary math, double-entry validation, schedules, receipts, gateways, statements, CSV/XLSX
packages/payroll/src/     -> Payroll periods, effective-dated compensation proration, adjustments, separation-of-duties, payslips
apps/web/src/server/finance/   -> Finance auth, fees.service.ts, accounting.service.ts, gateway.service.ts, demo-seed.ts
apps/web/src/server/payroll/   -> Payroll auth & payroll.service.ts
apps/worker/src/index.ts       -> Tenant-isolated BullMQ queues: arclivo-finance and arclivo-payroll
```

## 4. Subscription Entitlements & Environment Flags

- `SchoolFinanceSettings` configures receipt/invoice/journal prefixes (`FIN_RECEIPT`, `FIN_INV`, `FIN_JOURNAL`), currency, and default ledger account mappings.
- Phase 08 subscription feature gating checks `fees` and `payroll` entitlements without ever deleting historical financial records when a subscription tier changes.
- Live external financial execution flags default to disabled:
  - `FINANCE_GATEWAY_ENABLED="false"` (`FINANCE_GATEWAY_MODE="SANDBOX"`)
  - `PAYROLL_BANK_EXECUTION_ENABLED="false"`

## 5. Required Accountant & Legal Review Before Production Use

- Chartered Accountant / CPA review of the school's `ChartOfAccount` hierarchy, deferred tuition recognition vs. accrual billing, and restricted grant treatment.
- Statutory payroll rule verification (`StatutoryPayrollRuleVersion`) per state and entity before enabling payroll finalization.
- Legal and merchant onboarding verification before enabling `FINANCE_GATEWAY_ENABLED="true"` or automated bank disbursement APIs.
