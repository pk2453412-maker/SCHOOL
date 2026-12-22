# 09 — Local Testing Guide (No Passwords)

## 1. Automated Unit, Component & Bundle Verification (No Docker Needed)
```powershell
pnpm --filter @arclivo/finance typecheck
pnpm --filter @arclivo/finance test
pnpm --filter @arclivo/mobile typecheck
pnpm --filter @arclivo/mobile test
pnpm --filter @arclivo/mobile export:android
```

## 2. Live Isolated QA API Verification (Requires Docker Desktop)
1. Start **Docker Desktop** and confirm `arclivo-qa-qa-postgres-1` (`127.0.0.1:55433`) and `arclivo-qa-qa-redis-1` (`127.0.0.1:56380`) are running.
2. Launch the isolated QA web server on port `3005` using your local QA launcher (`NEXT_DIST_DIR=.next-qa-teacher`).
3. Run the Phase 3 verification script:
```powershell
node scripts/qa/accountant-phase3-qa.mjs
```
Results are saved to `artifacts/qa/accountant-mobile-phase3/accountant-phase3-results.json`.

## 3. Manual Accountant Workspace Walkthrough (Fictional Demo Accounts)
- Look up fictional test credentials locally in your ignored `.env.test.mobile-accounts` file (`SUNRISE_ACCOUNTANT_*` — never commit or print passwords).
- Sign in on the school app (or Expo dev client) with the school code and Accountant account → confirm app lands directly on `/(accountant)` with 5 tabs (`Home`, `Fees`, `Accounts`, `Reports`, `More`).
- Test flow:
  1. `Home` → check 4 KPI tiles, Collection Rate bar, Overdue spotlight.
  2. `Fees` → switch `All Outstanding` / `Overdue` / `Fee Structures`, tap `Scan QR` icon or open a student ledger.
  3. `Student Ledger` → check exact `₹` balance, open Receipt PDF link, tap `Refund` to confirm `paymentId` pre-fills on `/(accountant)/refunds`.
  4. `Collect Fees` → verify confirmation dialog, exact decimal validation (rejects `10.999` or negative), and idempotency key per payment.
  5. `Accounts` → switch `Expenses` / `Income` / `Journals` / `Chart of Accounts`, confirm contextual CTA updates, verify `Post Journal` appears on `DRAFT` vouchers.
  6. `Reports` → inspect authoritative minor-unit tiles & Trial Balance rows.
  7. `More` → verify `Employee Services` (`My Attendance`, `Leave Requests`, `My Payslips`) stays cleanly separated from school accounting.
  8. Switch language to Hindi → verify tabs (`होम`, `शुल्क`, `खाते`, `रिपोर्ट`, `अधिक`) and forms translate cleanly.
