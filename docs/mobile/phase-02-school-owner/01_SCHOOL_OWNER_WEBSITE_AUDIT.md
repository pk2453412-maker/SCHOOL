# 01 — School Owner Website Portal Audit (Phase 02)

## Scope
This audit covers the School Owner executive experience inside the shared Arclivo School Cloud repository (`apps/web` as authoritative functional reference, `apps/mobile` as target shared Expo/React Native + PWA client). No separate School Owner APK was created.

## Repository-Measured Portal Route Count
Direct filesystem scan of `apps/web/src/app/(portal)/portal/` measured **352 `page.tsx` files** across school modules (excluding dynamic `[module]` placeholder with 0 files). Key modules relevant to the School Owner executive role:

| Web Module | `page.tsx` Count | Owner Relevance | Mobile Strategy |
| --- | ---: | --- | --- |
| `dashboard` / `analytics` | 1 + 18 = 19 | Executive KPIs, smart alerts/insights | Dedicated `/(owner)` Home & `/(owner)/alerts` |
| `finance` + root fee/expense/income pages | 31 + 6 = 37 | Daily/monthly collections, outstanding, overdue, P&L, cash/bank, approvals | Dedicated `/(owner)/finance` + drill-down to `/(leadership)/finance/*` |
| `settings` (incl. branches) | 19 | Multi-branch list, status, branch comparison | Dedicated `/(owner)/branches` (settings edits remain web-first) |
| `hr` + `payroll` + `employees` + `departments` + `designations` + `leave` | 20 + 13 + 3 + 1 + 1 + 2 = 40 | Staff counts by dept/branch, expiring contracts, approvals, payroll | `/(owner)/reports` (HR tab) + `/(leadership)/hr` & `/(leadership)/payroll` |
| `attendance` + attendance shortcuts | 8 + 4 = 12 | Today's student & staff attendance, pending corrections/leaves | `/(owner)` Home KPI + `/(owner)/reports` (Attendance tab) + `/(leadership)/attendance` |
| `reports` + `financial-reports` + `exam-reports` + `attendance-reports` | 8 + 3 = 11 | Saved/executive reports | `/(owner)/reports` (Saved Reports tab) + `/(admin)/reports` |
| `admissions` + `students` + `guardians` | 6 + 13 + 2 = 21 | Enrollment & admissions pipeline | `/(owner)` Home KPI + `/(admin)/people` + `/(leadership)/admissions` |
| `examinations` + `academics` + `lms` | 31 + 12 + 23 = 66 | Academic oversight | `/(leadership)/examinations` & `/(leadership)/academics` |
| `activity` | 1 | Immutable school audit history | Dedicated read-only `/(owner)/activity` |
| `billing` | 1 | Subscription status, renewal, recent invoices, enabled modules | Dedicated read-only `/(owner)/subscription` |
| `website` + `communication` + `announcements` + `calendar` + `notifications` + `support` | 16 + 8 + 1 + 1 + 1 + 3 = 30 | School comms, notices, calendar, support | `/(leadership)/website`, `/(leadership)/notices`, `/(leadership)/calendar`, `/(shared)/*` |
| `transport` + `hostel` + `inventory` + `front-office` + `library` + `operations` | 5 + 7 + 8 + 1 + 17 + 1 = 39 | Campus operations oversight | `/(leadership)/operations` (permission-gated) |

## Key Backend Audit Findings Fixed in Phase 02
During source verification against `apps/web/src/server/`, three real API response-shape mismatches were discovered and fixed before completion:

1. **`GET /api/v1/school/activity`** (`apps/web/src/server/school/school-erp.service.ts:53-173`): returns `summary` and `branchName` (not `description`). Updated `OwnerActivityItem`, `app/(owner)/index.tsx`, and `app/(owner)/activity.tsx`.
2. **`GET /api/v1/school/analytics/insights`** (`apps/web/src/server/analytics/dashboards.service.ts:413-482`): returns `insights[]` with `explanation`, `suggestedAction`, `measuredValueText`, and `status` (not `summary`). Updated `OwnerInsightItem` and `app/(owner)/alerts.tsx`.
3. **`GET /api/v1/school/billing/overview`** (`apps/web/src/server/school/school-billing.service.ts:39-64`): returns `{ subscription, invoices, usageCounters, profile }` where `SchoolSubscription` contains `status`, `billingCycle`, `currency`, `agreedPriceMinor`, `snapshot`, `currentPeriodEnd`, `renewalAt`, `trialEndsAt`. Updated `OwnerBillingOverview` and `app/(owner)/subscription.tsx` (also reads `enabledFeatures` from `bootstrap.capabilities.enabledFeatures`).
4. **`GET /api/v1/school/finance/dashboard`** (`apps/web/src/server/finance/fees.service.ts:1869-2049`): also returns `schoolIncomeMinor`, `schoolExpensesMinor`, `netSurplusOrDeficitMinor`, `cashBalanceMinor`, `bankBalanceMinor`, `accountsPayableMinor`, `expensesAwaitingApprovalCount`, `pendingPaymentVerificationCount`, and `pendingRefundCount`. Wired these as typed fields and clean fallback on `app/(owner)/finance.tsx` Statements tab.
