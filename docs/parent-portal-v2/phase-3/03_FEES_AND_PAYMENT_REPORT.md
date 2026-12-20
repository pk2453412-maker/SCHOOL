# Phase 3 — Fees, Payments & Official Receipts Report

- `/portal/parent/fees` and `/portal/parent/payments` upgraded with consistent `ParentPageHeader`, `ParentSection`, and `ParentEmptyState` shells wrapping the existing authoritative `ParentFinanceCenter`.
- Reuses `GET /api/v1/school/fees/students/[studentId]/ledger`, `GET /api/v1/school/self-service/parent/fees/structure`, and existing Razorpay/Cashfree server-verified checkout/receipt workflows.
- Strictly enforces `can_access_fees` per linked child; never displays zero on failed requests; never generates unofficial receipts on the frontend; no real payments processed during development testing.
- Test result: `ParentFinanceCenter.test.tsx` (1/1 PASS).
