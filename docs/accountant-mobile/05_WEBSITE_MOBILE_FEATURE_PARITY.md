# 05 — Website ↔ Mobile Feature Parity (Accountant Phase 1)

| Feature | Website Route | Android / Expo Route | iPhone PWA | Backend API | Phase 1 Status | Phase 2 Remaining |
| --- | --- | --- | --- | --- | --- | --- |
| Financial Dashboard | `/portal/finance` | `/(accountant)` | Same responsive route | `GET /api/v1/school/finance/dashboard` | IMPLEMENTED | Collection trend charts & FY selector |
| Outstanding & Overdue Fees | `/portal/outstanding-fees` | `/(accountant)/fees` | Same | `GET /api/v1/school/fees/outstanding` | IMPLEMENTED | Class/section filters & reminders |
| Fee Structures | `/portal/fee-structure` | `/(accountant)/fees` (tab) | Same | `GET /api/v1/school/fees/structures` | IMPLEMENTED | Create/edit fee structures (web-first) |
| Collect Fees | `/portal/fee-collection` | `/(leadership)/finance/collect` | Same | `POST /api/v1/school/fees/payments` | EXISTING (linked) | Move/alias inside `(accountant)`, sandbox gateway QA |
| Student Financial Profile | Student ledger | `/(leadership)/finance/ledger/[studentId]` | Same | `GET /api/v1/school/fees/students/[id]/ledger` | EXISTING (linked) | Concessions/refund tabs inline |
| Receipts PDF | `/api/v1/school/fees/receipts/[id]/pdf` | Web/server PDF | Web/server PDF | `GET /api/v1/school/fees/receipts/[id]/pdf` | PARTIAL | Native PDF preview/share sheet |
| Expenses & Approvals | `/portal/expenses` | `/(accountant)/accounts` + `add-expense` | Same | `GET/POST /finance/expenses`, `/approve` | IMPLEMENTED | Camera bill attachment upload |
| Income Records | `/portal/income` | `/(accountant)/accounts` (Income tab) | Same | `GET /finance/expenses` (`income`), `POST /finance/income` | PARTIAL (read) | Add Income form screen |
| Journals & Chart of Accounts | `/portal/accounts` | `/(accountant)/accounts` (Journals/COA tabs) | Same | `GET /accounting/journals`, `/accounts` | IMPLEMENTED (read) | Create/post manual journal vouchers |
| Cashbook, Bankbook & Recon | `/portal/finance` | `/(accountant)/reconciliation` | Same | `GET /finance/reconciliation` | IMPLEMENTED (read) | Statement CSV import & match confirm |
| Financial Years & Budgets | `/portal/finance` | `/(accountant)/budgets` | Same | `GET /accounting/financial-years`, `/finance/budgets` | IMPLEMENTED (read) | Period close/reopen UI (web-first) |
| Payroll | `/portal/payroll` | `/(leadership)/payroll` | Same | `GET /payroll/periods`, `/runs/[id]/approve` | EXISTING (linked) | Read-only salary register & export |
| Vendors & Purchases | `/portal/procurement` | `/(accountant)/procurement` | Same | `GET /procurement/requisitions` | IMPLEMENTED (read) | PO approval & vendor invoice flow |
| Financial Reports & Trial Balance | `/portal/financial-reports` | `/(accountant)/reports` | Same | `GET /finance/reports`, `/accounting/trial-balance` | IMPLEMENTED (summary) | Native PDF/XLSX/CSV download/share |
| Employee Self-Service | `/portal/employee/*` | `/(employee)/*` (via More) | Same | `/self-service/employee/*` | EXISTING (separated) | Full live device verification |
| Refunds & Reversals | `/portal/finance` | Not yet created | — | `POST /fees/refunds`, `/payments/[id]/reverse` | PHASE 2 | Dedicated screens & dual-review UI |
| Concessions & Scholarships | `/portal/discounts` | Not yet created | — | Existing fee services | PHASE 2 | Dedicated mobile request/review UI |
