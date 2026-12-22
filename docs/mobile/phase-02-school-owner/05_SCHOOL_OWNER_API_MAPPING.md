# 05 — School Owner API Mapping (Phase 02)

All hooks live in [owner-api.ts](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/src/features/owner/owner-api.ts) and include `(schoolId, branchId, sessionId?, workspaceEpoch)` in React Query keys so tenant/branch/session switches never leak cached data.

| Hook | Endpoint | Backend File Verified | Key Response Fields Used |
| --- | --- | --- | --- |
| `useOwnerAdminDashboard` | `GET /api/v1/mobile/dashboards/admin` | `apps/web/src/app/api/v1/mobile/dashboards/[role]/route.ts` | `dashboard.widgets[]` (`students.active_total`, `hr.teacher_count`, `school.user_memberships`, `admissions.application_count`, `attendance.student_today`), `attendanceSummary`, `financeSummary`, `pendingApprovalsCount`, `pendingApprovals`, `announcements` |
| `useOwnerFinanceDashboard` | `GET /api/v1/school/finance/dashboard` | `apps/web/src/app/api/v1/school/finance/dashboard/route.ts` | `currency`, `feesCollectedTodayMinor`, `feesCollectedThisMonthMinor`, `totalOutstandingMinor`, `totalOverdueMinor`, `collectionPercentage`, `schoolIncomeMinor`, `schoolExpensesMinor`, `netSurplusOrDeficitMinor`, `cashBalanceMinor`, `bankBalanceMinor`, `accountsPayableMinor`, `expensesAwaitingApprovalCount`, `pendingPaymentVerificationCount`, `pendingRefundCount` |
| `useOwnerFinanceReports` | `GET /api/v1/school/finance/reports` | `apps/web/src/app/api/v1/school/finance/reports/route.ts` | `statements`, `cashAndBank`, `receivablesAging`, `budgets` |
| `useOwnerOutstanding` | `GET /api/v1/school/fees/outstanding` | `apps/web/src/app/api/v1/school/fees/outstanding/route.ts` | `currency`, `totalOutstandingMinor`, `items[]` (`invoiceId`, `invoiceNumber`, `studentId`, `studentName`, `admissionNumber`, `outstandingMinor`, `daysOverdue`, `status`) |
| `useOwnerBranches` | `GET /api/v1/school/settings/branches` | `apps/web/src/app/api/v1/school/settings/branches/route.ts` | `branches[]` (`id`, `name`, `code`, `city`, `isActive`, `is_active`, `status`, `studentCount`, `employeeCount`) |
| `useOwnerHrReports` | `GET /api/v1/school/hr/reports` | `apps/web/src/app/api/v1/school/hr/reports/route.ts` | `byDepartment[]`, `byBranch[]`, `byStatus[]`, `byEmploymentType[]`, `expiringContracts[]`, `pendingDocumentVerifications`, `pendingOnboardings` |
| `useOwnerAttendanceDashboard` | `GET /api/v1/school/attendance/dashboard?date=` | `apps/web/src/app/api/v1/school/attendance/dashboard/route.ts` | `targetDate`, `studentAttendance`, `staffAttendance`, `pendingCorrections`, `pendingLeaves` |
| `useOwnerActivity` | `GET /api/v1/school/activity?page=0&pageSize=25` | `apps/web/src/app/api/v1/school/activity/route.ts` | `items[]` (`id`, `action`, `summary`, `entityType`, `actorName`, `branchName`, `createdAt`) |
| `useOwnerInsights` | `GET /api/v1/school/analytics/insights` | `apps/web/src/app/api/v1/school/analytics/insights/route.ts` | `insights[]` (`id`, `title`, `explanation`, `suggestedAction`, `measuredValueText`, `severity`, `status`) |
| `useOwnerBillingOverview` | `GET /api/v1/school/billing/overview` | `apps/web/src/app/api/v1/school/billing/overview/route.ts` | `subscription` (`status`, `billingCycle`, `currency`, `agreedPriceMinor`, `snapshot`, `currentPeriodEnd`, `renewalAt`, `trialEndsAt`), `invoices[]`, `usageCounters[]`, `profile` |

Non-existent routes avoided: `/api/v1/school/analytics/overview` and `/api/v1/school/billing` do not exist in this repository and are NOT called.
