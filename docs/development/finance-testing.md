# Finance & Payroll Testing Guide (Phase 21)

## 1. Test Suites & Scopes

| Suite / Command | Location | What It Verifies | Environment Required |
| --- | --- | --- | --- |
| `@arclivo/finance` Unit Tests | `packages/finance/tests/finance.test.ts` | BigInt money math, rounded installments, double-entry validation, receipt QR, gateway HMAC/discrepancies, TB/BS statements, CSV sanitization | Node (offline Vitest) |
| `@arclivo/payroll` Unit Tests | `packages/payroll/tests/payroll.test.ts` | Mid-month joins/revisions, paid vs unpaid leave proration, negative net pay flags, statutory blocks, advance recovery caps, 3-way approval | Node (offline Vitest) |
| Shared Package Tests | `packages/storage/src/index.test.ts`, `packages/notifications/src/index.test.ts`, `packages/cache/src/index.test.ts`, `packages/permissions/src/engine/policy-evaluator.test.ts` | Finance/Payroll private buckets, notification seeds, school-scoped cache isolation, RBAC least-privilege templates | Node (offline Vitest) |
| Phase 21 Integration, Gateway, Security & UI Suite | `packages/website-builder/vitest.phase21.config.ts` (`tests/phase21/*.test.{ts,tsx}`) | Fee lifecycle, partial/advance payments, receipts (`%PDF`), discounts/refunds/reversals, journal balance/closed periods/reopen, expense dual control, Razorpay/Cashfree HMAC webhooks, concurrent offline+online settlement, payroll workflow, RBAC & cross-school isolation, 3-school simulation, React SSR component rendering | Node + `tests/phase21/db-mock.ts` |
| Live PostgreSQL RLS Isolation Suite | `packages/database/src/finance-payroll-isolation.test.ts` | Live `ENABLE`/`FORCE ROW LEVEL SECURITY` enforcement across School A & School B using restricted role (`app_runtime`) | Live PostgreSQL (`TENANT_TEST_DATABASE_URL`) |

## 2. Running Verification Commands (Windows / pnpm / Vitest)

```powershell
# Core Domain & Shared Package Tests
.\packages\finance\node_modules\.bin\vitest.CMD run --config .\packages\finance\vitest.config.ts
.\packages\payroll\node_modules\.bin\vitest.CMD run --config .\packages\payroll\vitest.config.ts
.\packages\storage\node_modules\.bin\vitest.CMD run .\packages\storage\src\index.test.ts
.\packages\notifications\node_modules\.bin\vitest.CMD run .\packages\notifications\src\index.test.ts
.\packages\cache\node_modules\.bin\vitest.CMD run .\packages\cache\src\index.test.ts
.\packages\permissions\node_modules\.bin\vitest.CMD run .\packages\permissions\src\engine\policy-evaluator.test.ts

# Phase 21 End-to-End Integration, Gateway, Payroll, RBAC & UI Suite
.\node_modules\.bin\vitest.CMD run --config .\packages\website-builder\vitest.phase21.config.ts

# Prisma Validation & Client Generation
.\packages\database\node_modules\.bin\prisma.CMD validate --schema .\packages\database\prisma\schema.prisma

# TypeScript Checks
.\packages\finance\node_modules\.bin\tsc.CMD -p .\packages\finance\tsconfig.json --noEmit
.\packages\payroll\node_modules\.bin\tsc.CMD -p .\packages\payroll\tsconfig.json --noEmit
.\apps\worker\node_modules\.bin\tsc.CMD -p .\apps\worker\tsconfig.json --noEmit
.\apps\web\node_modules\.bin\tsc.CMD -p .\apps\web\tsconfig.json --noEmit
```

## 3. Environment Blockers & Notes

- `packages/database/src/finance-payroll-isolation.test.ts` and live PostgreSQL migration execution (`20261224000100_finance_accounting_payroll`) require a running PostgreSQL instance with `DATABASE_URL` / `TENANT_TEST_DATABASE_URL`. When unset in offline development environments, the RLS integration test skips cleanly without fabricating database pass results.
- Live payment gateway execution (`FINANCE_GATEWAY_ENABLED="false"`) and live bank salary transfers (`PAYROLL_BANK_EXECUTION_ENABLED="false"`) are disabled in all test and default development configurations.
