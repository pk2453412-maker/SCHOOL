# 03 — Mobile Navigation Structure (`/(accountant)`)

Implemented inside the existing school-branded Expo app (`apps/mobile/app/(accountant)/_layout.tsx`) with `backBehavior="history"` and `WorkspaceRouteGuard group="ACCOUNTANT"`:

1. **Home** (`/(accountant)`) — Dedicated Financial Dashboard (4 KPI tiles, Collection Rate bar, 6 quick actions, overdue invoices spotlight)
2. **Fees** (`/(accountant)/fees`) — Student Fee Management (All Outstanding, Overdue, Fee Structures, Search, Collect Fees, Student Ledger link)
3. **Accounts** (`/(accountant)/accounts`) — Expenses (Approve/Reject), Income, Journals, Chart of Accounts, Add Expense
4. **Reports** (`/(accountant)/reports`) — Authoritative Income/Expense/Net/Receivables/Cash/Bank aggregates + Trial Balance preview
5. **More** (`/(accountant)/more`) — Payroll, Bank & Reconciliation, Financial Years & Budgets, Vendors & Purchases, **Employee Services** (separate personal section), Notifications, Profile & Settings, Security, Help & Support, Workspace Switcher, Sign out

Hidden nested screens (`href: null`): `add-expense`, `reconciliation`, `budgets`, `procurement`.
