# 10 — Automated Test Results (Phase 02)

Executed on **2026-12-22** after aligning `activity`, `insights`, `billing/overview`, and `finance/dashboard` response shapes to the authoritative backend services.

## TypeScript Typecheck
```text
Command: pnpm --filter @arclivo/mobile typecheck
Result:  PASS (EXIT=0)
```

## ESLint (Phase 02 Scope)
```text
Command: pnpm --filter @arclivo/mobile exec eslint "app/(owner)" "app/(roles)/school-owner.tsx" "app/(roles)/branch-admin.tsx" src/features/owner src/features/workspace/role-registry.ts src/navigation/route-policy.ts src/navigation/guards.ts tests/phase02-school-owner.test.tsx tests/phase01-12-role-foundation.test.ts
Result:  PASS (EXIT=0, 0 errors, 0 warnings)
```

## Vitest Full Mobile Suite
```text
Command: pnpm --filter @arclivo/mobile test
Result:  PASS (EXIT=0)
Files:   31 passed (31)
Tests:   155 passed (155)
Time:    7.55s
```

### Phase 02 Test Coverage (`tests/phase02-school-owner.test.tsx`, 7 tests)
1. Routes `SCHOOL_OWNER` to `/(owner)` and blocks `STUDENT` (plus `phase01-12-role-foundation.test.ts` updated and passing across all 12 roles & fail-closed checks).
2. Renders exactly 5 bottom tabs in English (`Home`, `Branches`, `Finance`, `Reports`, `More`) and Hindi (`होम`, `शाखाएँ`, `वित्त`, `रिपोर्ट`, `अधिक`), and hides `activity`, `subscription`, `alerts` (`href: null`).
3. Deterministic multi-branch collection math (`12_000_000n + 8_000_000n + 5_000_000n = 25_000_000n` → `₹2,50,000`), privacy masking (`₹•••••`), and `computeSafePctChange` zero-division guard (`null`).
4. Executive Home KPIs from real `dashboard.widgets[]` contract + live privacy toggle interaction.
5. Branches screen 2-branch side-by-side comparison using real `hr/reports` `byBranch` counts.
6. Finance `Statements` tab + conditional `My Workspace` visibility (hidden without employee link, shown with employee link).
7. Live backend shape alignment for `Activity` (`summary`), `Alerts` (`explanation`, `measuredValueText`), and `Subscription` (`{ subscription, invoices, usageCounters, profile }` + `enabledFeatures`).

### Known Non-Fatal Test Warnings
- Pre-existing React `act(...)` stderr warnings and Node `ExperimentalWarning: localStorage is not available` appear during Vitest jsdom runs; all assertions pass.
