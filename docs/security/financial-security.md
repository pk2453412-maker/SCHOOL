# Financial Security Architecture & Controls (Phase 21)

## 1. Multi-Tenant & Branch Isolation

- **Database Layer**: All 72 Phase 21 tables enforce `school_id` composite foreign keys (`[id, school_id]`, `ON DELETE RESTRICT`), PostgreSQL Row-Level Security (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) bound to `app.current_school_id`, and restricted non-superuser runtime credentials verified by `packages/database/src/finance-payroll-isolation.test.ts`.
- **Service Layer**: `runFinanceTransaction` (`apps/web/src/server/finance/finance-auth.ts`) wraps all reads/writes in `withTenantTransaction`, enforces `schoolStatus` checks, validates Phase 08 entitlements without blocking historical access, and checks `assertFinanceBranchAuthorized` for branch-scoped staff while limiting guardians via `assertLinkedStudentScope` strictly to actively linked `StudentGuardianRelationship` records.
- **Cache Isolation**: Redis keys (`financeCachePrefix` / `financeCacheKey` in `@arclivo/cache`) always embed `schoolId` (`fin:v1:${schoolId}:...`); mutation paths call `invalidateSchoolFinanceCache`. Authoritative mutation checks always re-query PostgreSQL inside `FOR UPDATE` transactions and never rely on cached balances.

## 2. RBAC & Dual-Control Separation

36 Section 66 permissions registered across `packages/permissions/src/registry/permission-registry.ts` and `role-registry.ts`:
- `PARENT` receives strictly `LINKED` read-only fee/receipt scope and linked checkout initiation; cannot view school journals, other students' ledgers, or payroll.
- `TEACHER` / `CLASS_TEACHER` receive zero school fee/accounting/payroll admin permissions (only `OWN` self-service payslip view).
- Dual control (`requestedByUserId !== approverUserId` and `submittedByUserId !== approverUserId`) blocks self-approval on `FeeRefund` (`decideRefundApproval`) and `ExpenseRecord` (`decideExpenseApproval`).

## 3. Financial Immutability, Audit & Webhook Defense

- PostgreSQL triggers (`prevent_posted_journal_mutation`, `prevent_posted_journal_line_mutation`, `prevent_fee_receipt_mutation`) block tampering with posted accounting journals and issued receipts.
- Payment webhooks authenticate endpoints via DB merchant binding + constant-time raw-body HMAC verification, reject replays via `[schoolId, provider, providerEventId]`, and prevent merchant/amount tampering.
- Bank account credentials are never stored; account/routing secrets support encrypted storage and masked last-4 rendering.
- All audit records use `@arclivo/database/audit` (`writeFinanceAudit`) excluding PII/secret keys, and CSV exports escape formula-leading payloads.
