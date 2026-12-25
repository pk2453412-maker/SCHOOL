# Phase 24 — Cross-Portal & Tenant Boundary Tests

**Scope:** Cross-role visibility across `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN` (`SINGLE_BRANCH` mode), `PRINCIPAL`, `ACCOUNTANT`, and restricted roles (`STUDENT` / `PARENT` / `TEACHER`).

---

## 1. Cross-Portal Matrix

| Case ID | Source -> Target Workflow | Verified Contract | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **OW-XPORT-01** | **Accountant Finance -> Owner Executive Dashboard & Statements** | Owner Financial Overview & Statements read `/api/v1/school/finance/dashboard`, `/reports`, and `/fees/outstanding` using shared `formatMinorMoney` BigInt formatting | `apps/mobile/tests/phase02-school-owner.test.tsx`, `phase24-owner-enhancements.test.tsx` | **PASS** |
| **OW-XPORT-02** | **School-Wide Owner vs `SINGLE_BRANCH` Admin Audit Activity** | `getSchoolActivityTimeline()` shows both `Main Campus` (`log-1`) and `North Campus` (`log-3`) to `SCHOOL_WIDE` Owner, while restricting `SINGLE_BRANCH` actors to authorized branch + school-global (`null`) rows | `tests/qa/phase24-owner-backend.test.ts` (`2/2 PASS`) | **PASS** |
| **OW-XPORT-03** | **Student / Non-Admin Isolation from `/(owner)`** | `isRouteAuthorizedForSession("/(owner)", student, "STUDENT")` evaluates `false`; `SCHOOL_OWNER` has zero `platform.*` SaaS permissions | `apps/mobile/tests/phase02-school-owner.test.tsx`, `tests/qa/phase24-owner-backend.test.ts` | **PASS** |
| **OW-XPORT-04** | **Live multi-user E2E sync across Web, PWA & Android Emulator** | Real DB & device verification | Unavailable (Docker PostgreSQL & `adb`/emulator absent) | **BLOCKED** |
