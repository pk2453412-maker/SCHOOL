# Phase 6 mobile feature coverage

The [route inventory](MOBILE_ROUTE_INVENTORY.json) enumerates screen routes and direct API references found in their source. A source entry records wiring. The authenticated API runner writes execution evidence to `artifacts/qa/mobile-v2-phase5-6`.

| Work area | Implemented routes and behavior | Work still required |
| --- | --- | --- |
| Employee | Employee home, attendance, leave, pay slips, assigned tasks, assets, documents and profile. Attendance reads the server's nested monthly response. | Complete self-service mutation and download scenarios on QA records. |
| HR | Admin People and employee profiles, leave and correction approvals, new Workforce reports by department, branch, employment type and status. | Complete mobile onboarding, recruitment, payroll, employee registration and document administration. |
| Accountant | Existing Finance overview, fee collection, student ledger and expenses. | Test isolated collection, duplicate payments, refunds, receipts and reporting. |
| Reception | Shared Campus Operations route, verified visitor list, permission-gated check-in and confirmed check-out. | Verify appointment, enquiry and visitor pass workflows. |
| Admissions | Existing intake list and application detail through leadership routes. | Verify review and enrollment on linked QA applications. |
| Library | Catalogue search and condition-aware barcode return on Campus Operations. | Complete issue, renewals, reservations and native scanner integration tests. |
| Transport | Existing scoped bus trip list now exposes API errors and retry. | Vehicle and route management, allocations, boarding and authorized trip changes. |
| Hostel | Existing hostel list with API error and retry states. | Room and bed assignment, roll call, leave approval and gate return workflows. |
| Inventory | Stock balances use the API's decimal quantity and names resolved within the same branch scope. | Stock receipts, issues, transfers and stocktake workflows. |
| Other school roles | Shared Admin, Principal and Employee families. The [role inventory](ROLE_WORKSPACE_INVENTORY.md) identifies known profiles. | Role-specific workflows, website management and custom permissions. |
| Advanced mobile | Existing notifications, QR and barcode scanner, permissions, secure document viewer, biometric app lock, offline queue and synchronization. | Provider, physical device, conflict recovery, file lifecycle and cross-role verification. |

## QA startup

1. Start Docker Desktop and prepare the ignored `.env.test.local` from `.env.test.example` with fresh local credentials.
2. Run `pnpm qa:setup`. Verify the reported QA marker, restricted runtime login, migrations, Redis and storage. The generic command reports its fixture prerequisite separately.
3. Run `pnpm qa:mobile:seed`. It verifies the QA database, reuses the fictional mobile seed and writes credentials to the ignored `.env.test.mobile-accounts`.
4. In its own terminal, run `pnpm qa:mobile:web`. The localhost API listens on port 3001.
5. Run `pnpm qa:mobile:integration`. The runner verifies the QA web process before sending credentials or test mutations. Persona names can be passed to focus a rerun, for example `pnpm qa:mobile:integration PARENT TEACHER`.
