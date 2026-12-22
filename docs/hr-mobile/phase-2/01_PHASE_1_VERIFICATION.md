# 01 — Phase 1 Verification (HR Mobile Phase 2)

**Date:** 2026-12-21  
**Verified Source:** `apps/mobile/app/(hr)/` + `apps/mobile/src/features/hr/` + `role-routes.ts` / `route-policy.ts` / `guards.ts` / `role-capabilities.ts`.

## Confirmed Working from Phase 1
- Dedicated 5-tab `/(hr)` workspace (`Home`, `Employees`, `Attendance`, `Approvals`, `More`) inside the shared school-branded mobile app (**NO separate HR APK**).
- `isHrBootstrap()` routes pure HR profiles (`ADMIN` and `EMPLOYEE` families) directly to `/(hr)` without affecting `/(admin)`, `/(principal)`, `/(accountant)`, `/(librarian)`, `/(teacher)`, `/(student)`, or `/(parent)`.
- All 13 Phase 1 HR files + reused `employees/[id]`, `payroll`, `hr-onboarding`, `hr-recruitment`, `notices`, and separated `(employee)/*` personal services compile and pass tests.

## Phase 2 Gaps Completed in This Turn
1. **Organization Chart (`/(hr)/org-chart`):** Connected to `GET /api/v1/school/hr/organization-chart` and linked from `More`.
2. **Employee Transfer / Promotion & Separation (`/(hr)/lifecycle`):** Connected to `POST /api/v1/school/employees/[id]/transfer` and `POST /api/v1/school/employees/[id]/separation` (with `finalizeAccessRevocationNow: false` safety default so historical records stay intact).
3. **Single ID Card & Certificate Issuance (`/(hr)/document-issue`):** Connected to `POST /api/v1/school/employees/[id]/id-card` (Portrait/Landscape + QR toggle) and `POST /api/v1/school/employees/[id]/certificates`.
4. **Employee Profile Quick Actions (`employees/[id].tsx`):** Added HR-permission-gated **Issue ID / Cert** and **Transfer / Exit** buttons pre-filling `employeeId`.
5. **Shift Assignment (`/(hr)/shifts`):** Added **Assign Shift** `BottomSheet` calling `POST /api/v1/school/attendance/shifts` (`mode: "ASSIGN"`).
6. **Deterministic Phase 2 Helpers & Tests:** Added `computeNetSalaryMinor()` and `computeWorkedMinutes()` in `hr-api.ts` plus Scenarios A–H test suite `tests/hr-phase2-calculations.test.ts`.
7. **Live Isolated QA Script:** Created `scripts/qa/hr-phase2-erp.mjs` (30 checks across 20 HR endpoints, 7 connected role dashboards, 2 RBAC boundaries, and Web↔Android exact report parity).
