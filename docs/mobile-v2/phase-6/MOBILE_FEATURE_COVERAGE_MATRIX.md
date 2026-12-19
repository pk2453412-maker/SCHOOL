# Phase 6 mobile feature coverage

The [route inventory](MOBILE_ROUTE_INVENTORY.json) enumerates **147 screen routes** (17 dynamic) and direct API references found in source. A source entry records wiring, not runtime execution. See `BUSINESS_WORKFLOW_TEST_REPORT.md` for what was actually executed.

| Work area | Implemented mobile behavior | Remaining gap |
| --- | --- | --- |
| Employee | Home, attendance punch, leave request/withdraw, payslips, tasks, assets, HR documents, profile, service/profile-correction requests | Connected mutation evidence and full offline draft checks |
| HR | People directory, employee profile, workforce reports, onboarding summary, recruitment dashboard/requisitions/candidates, payroll periods/runs/review/approve/payslip generation | Employee create/edit, onboarding task updates, requisition creation, document administration |
| Accountant | Finance dashboard, fee collection with idempotency, student ledger, expenses, financial reports and receivables | Refund requests, invoice/receipt management screens, connected sandbox collection evidence |
| Reception | Visitor check-in/check-out with idempotency, appointment scheduling/cancellation | Visitor pass, enquiry creation, full front-office queue in connected QA |
| Admissions | Application directory, filters, detail, approve/reject, enrollment conversion, admission enquiry follow-up | Document verification checklist and connected enrollment evidence |
| Library | Overview, catalogue search, issue, barcode return, active loans, renewal, reservations | Reservation creation UI, scanner-to-return auto-fill, connected circulation evidence |
| Transport | Overview, vehicle/route/stop view, trips and status progression, passenger event recording, student allocation/cancel | Vehicle/route creation, driver directory, connected assignment evidence, authorized live tracking only when a service exists |
| Hostel | Overview, rooms/beds, residents/checkout, roll-call attendance, leave decisions | Room creation, gate pass release/return UI, connected occupancy evidence |
| Inventory | Stock balances, item directory, stock receipt, issue request submit/approve/reject, movements | Transfers, stocktakes, asset assignment UI, QR lookup integration |
| Remaining roles | Admin, Principal, Vice Principal, Academic Coordinator, Examination Controller share leadership screens; Website Manager has website status/pages; custom roles use capability-driven visibility | Dedicated examination-lock controls, custom-role runtime proof with a real custom role |
| Advanced mobile | Existing scanner, notifications center/preferences, document viewer, biometric lock, upload queue, offline cache/queue, universal search | Physical device verification, provider configuration, push delivery proof |

## QA startup

1. Start Docker Desktop and create the ignored `.env.test.local` from `.env.test.example` with fresh local credentials.
2. Run `pnpm qa:setup`.
3. Run `pnpm qa:mobile:seed`; credentials are written to the ignored `.env.test.mobile-accounts`.
4. In another terminal run `pnpm qa:mobile:web` (localhost API on port 3001).
5. Run `pnpm qa:mobile:integration`. Focus a persona with e.g. `pnpm qa:mobile:integration LIBRARIAN TRANSPORT_MANAGER`.
