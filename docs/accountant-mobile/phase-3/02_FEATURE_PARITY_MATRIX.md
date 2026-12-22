# 02 — Complete Feature Parity Matrix (Website vs Mobile)

| ERP Feature | Accountant Web Portal | Mobile Route / Screen | Status | Notes |
| --- | --- | --- | --- | --- |
| Financial Dashboard (KPIs, Rate, Overdue) | `/portal/school/finance` | `/(accountant)/index` | **PASS** | Exact minor-unit formatting, pull-to-refresh |
| Student Fee Search & Outstanding | `/portal/school/fees` | `/(accountant)/fees` | **PASS** | All Outstanding, Overdue, Fee Structures tabs + QR icon |
| Fee Collection (Cash/UPI/Bank/Card) | `/portal/school/fees/collect` | `/(leadership)/finance/collect` | **PASS** | Exact BigInt validation, idempotency key, confirmation dialog |
| Student Fee Ledger & Invoices | `/portal/school/fees/students/[id]` | `/(leadership)/finance/ledger/[studentId]` | **PASS** | BigInt formatting, receipt PDF URL, direct Refund link |
| Receipt PDF Download/Preview | `/api/v1/school/fees/receipts/[id]/pdf` | External PDF link from Ledger | **PARTIAL** | Browser download link wired; native `expo-print`/thermal printer untested |
| Student ID QR Lookup | Web search / scanner | `/(shared)/scanner` → Open Fee Ledger | **PASS** (code/route) | Physical camera hardware untested |
| Expenses List & Approval/Rejection | `/portal/school/finance/expenses` | `/(accountant)/accounts` (Expenses) | **PASS** | Confirmation dialog + RBAC-gated decision buttons |
| Add Expense | `/portal/school/finance/expenses/new` | `/(accountant)/add-expense` | **PASS** | Camera bill attachment adapter deferred (text bill ref supported) |
| Non-Fee Income List & Create | `/portal/school/finance/income` | `/(accountant)/accounts` + `add-income` | **PASS** | Exact BigInt input, deposit & income ledger selection |
| Fee Refunds & Payment Reversals | `/portal/school/fees/refunds` | `/(accountant)/refunds` | **PASS** | Audited counter-entries, pre-filled `paymentId` from ledger |
| Journal Vouchers List & Post | `/portal/school/accounting/journals` | `/(accountant)/accounts` (Journals) | **PASS** | Post Journal button for `DRAFT` vouchers |
| New Balanced Journal Voucher | `/portal/school/accounting/journals/new` | `/(accountant)/journal-create` | **PASS** | Live BigInt `BALANCED` / `UNBALANCED` gate |
| Chart of Accounts | `/portal/school/accounting/accounts` | `/(accountant)/accounts` (COA) | **PASS** | Read-only ledger balances |
| Financial Reports & Trial Balance | `/portal/school/finance/reports` | `/(accountant)/reports` | **PASS** | Authoritative tiles + TB rows; CSV/XLSX/PDF export note points to Web ERP |
| Bank & Cash Reconciliation | `/portal/school/finance/reconciliation` | `/(accountant)/reconciliation` | **PASS** | Cash/Bank balances, accounts, unmatched rows |
| Financial Years & Budgets | `/portal/school/accounting/financial-years` | `/(accountant)/budgets` | **PASS** | FY status + budget utilization |
| Vendors & Purchase Requisitions | `/portal/school/procurement` | `/(accountant)/procurement` | **PASS (RBAC)** | Sunrise Accountant returns accurate HTTP 403; error state handled honestly |
| Payroll Periods & Runs | `/portal/school/payroll` | `/(leadership)/payroll` | **PASS** | Reused leadership screen |
| Personal Employee Services | `/portal/employee/*` | `/(accountant)/more` → `/(employee)/*` | **PASS** | Strictly separated from school accounting |
| Online Gateway Checkout (Razorpay/Cashfree) | Web checkout | Backend sandbox adapter tested | **NOT TESTED (live)** | Sandbox credentials not configured; zero real charges |
| Thermal / A4 Hardware Printer | Browser print | Not wired natively | **NOT TESTED** | Physical printer not attached |
