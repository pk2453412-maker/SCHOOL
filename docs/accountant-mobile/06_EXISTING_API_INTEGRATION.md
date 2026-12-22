# 06 — Existing API Integration (Accountant Mobile Phase 1)

Implemented in `apps/mobile/src/features/accountant/accountant-api.ts` reusing `mobileApi` and React Query (`@tanstack/react-query`) with tenant/branch/epoch-scoped keys and `AppState` foreground cache invalidation:

| Hook | Method | Endpoint |
| --- | --- | --- |
| `useAccountantDashboard` | GET | `/api/v1/school/finance/dashboard` |
| `useAccountantOutstanding` | GET | `/api/v1/school/fees/outstanding` |
| `useAccountantFeeStructures` | GET | `/api/v1/school/fees/structures` |
| `useAccountantExpensesAndIncome` | GET | `/api/v1/school/finance/expenses` |
| `useCreateAccountantExpense` | POST | `/api/v1/school/finance/expenses` |
| `useApproveAccountantExpense` | POST | `/api/v1/school/finance/expenses/[id]/approve` |
| `useAccountantAccounts` | GET | `/api/v1/school/accounting/accounts` |
| `useAccountantJournals` | GET | `/api/v1/school/accounting/journals?page=1&pageSize=30` |
| `useAccountantReports` | GET | `/api/v1/school/finance/reports` |
| `useAccountantTrialBalance` | GET | `/api/v1/school/accounting/trial-balance` |
| `useAccountantReconciliation` | GET | `/api/v1/school/finance/reconciliation` |
| `useAccountantFinancialYears` | GET | `/api/v1/school/accounting/financial-years` |
| `useAccountantBudgets` | GET | `/api/v1/school/finance/budgets` |
| `useAccountantProcurement` | GET | `/api/v1/school/procurement/requisitions?limit=50` |

Note: `POST`-only endpoints (`bank-accounts`, `income`, `purchase-orders`) were caught during route audit and intentionally NOT called with `GET`.
