# Statutory Payroll Configuration Policy (Phase 21)

## 1. Zero-Hardcoded-Rates Principle

Arclivo School Cloud explicitly **does NOT hardcode** statutory Provident Fund (EPF), Employees' State Insurance (ESI), Professional Tax (PT), Labour Welfare Fund, TDS income tax slabs, gratuity formulas, or leave-encashment formulas. Actual statutory applicability varies by entity registration headcount, employee wage ceilings, state jurisdiction, wage code definitions, and effective financial dates.

## 2. Effective-Dated Configuration (`StatutoryPayrollRuleVersion`)

- Stored per `schoolId` (`statutory_payroll_rule_versions`) with `ruleCode`, `jurisdiction`, `effectiveFrom`, `effectiveTo`, `configuration` (JSON storing verified employee/employer basis points and wage ceiling), and `isEnabled`.
- `configureStatutoryRuleVersion` (`apps/web/src/server/payroll/payroll.service.ts`) records an audit log (`payroll.statutory.configured`) with reviewer metadata whenever rules change.

## 3. Fail-Closed Enforcement

- During `createAndCalculatePayrollRun`, if no enabled effective `StatutoryPayrollRuleVersion` exists (and the school has not recorded an explicit reviewed exemption rule `isExemptReviewed: true` verified by a qualified payroll accountant), every entry receives `STATUTORY_RULES_UNCONFIGURED`, `run.hasBlockingFlags = true`, `run.status = "REVIEW_REQUIRED"`, and `approveOrReviewPayrollRun` rejects finalization (`409`).
- Final settlement statutory components (gratuity, notice pay, leave encashment) similarly remain blocked until accountant-reviewed contractual or statutory rules are configured (`EmployeeFinalSettlement`).

## 4. Required Legal & Chartered Accountant Review

Before enabling live payroll in production, each school must obtain formal sign-off from its Chartered Accountant / labour-law advisor confirming applicable EPF, ESI, state Professional Tax, and Income Tax TDS deduction settings and record `StatutoryPayrollRuleVersion` entries accordingly.
