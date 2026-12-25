# Phase 15 — Leave, Outpass, and Student Movement Tests

## 1. Automated Verification Executed

1. **Leave Decision & Gate Pass Release Endpoint Alignment (Mobile UI)**
   - File: `apps/mobile/tests/phase12-hostel-workspace.test.tsx`
   - Case: `submits real backend leave decision and gate-pass handover endpoints without calling removed endpoints`
   - Result: **PASS** —
     - Clicking `Approve` opens the `ConfirmationDialog`; confirming calls `PATCH /api/v1/school/hostel/leave-requests/${LEAVE_ID}/decision`.
     - Switching to `Outpasses & Handover`, clicking `Verify & Handover`, and confirming calls `POST /api/v1/school/hostel/gate-passes/${PASS_ID}/release`.
     - Asserted zero calls to removed `/workspace/facilities` or `/workspace/resident` routes.
2. **Stale Parent Consent & Guardian Handover Rules (Shared Domain)**
   - File: `packages/operations/tests/hostel-phase12.test.ts`
   - Scope: `isParentConsentStaleAfterEdit`, `validateGuardianHandover`, `validateOutpassEligibility`
   - Result: **PASS** — All unit assertions in `@arclivo/operations` pass (`HOSTEL_PHASE12` + `HOSTEL_WORKSPACE`).
3. **Offline Queuing Block for Sensitive Transitions**
   - File: `packages/operations/tests/hostel-workspace.test.ts` & `apps/mobile/tests/phase12-hostel-workspace.test.tsx`
   - Case: `never queues approvals, departures or confidential records` / `prevents unsafe offline queuing for leave approvals & confidential records`
   - Result: **PASS** — Offline queue rejects `APPROVE_LEAVE`, `RELEASE`, `OUTPASS`, `CHECKOUT`, and confidential records (`"online authorized session"` / `"Confidential records"`).

## 2. Code Fixes Verified Across Mobile & Web

- `HostelRequestsModuleScreen.tsx`:
  - Parent consent request uses `POST /api/v1/school/hostel/workspace/consent-request` with `allocationId`, verified `guardianRelationshipId`, `destination`, `reason`, `departureAt`, `returnBy`.
  - Leave date revision uses `POST /api/v1/school/hostel/workspace/leave-revise` (`{ requestId }`).
  - Gate pass issue submits `studentId`, `leaveRequestId`, `guardianAuthorizationId`, `pickupGuardianRelationshipId`, `pickupPersonName`, `purpose`, `expectedReturnAt` to `POST /api/v1/school/hostel/gate-passes`.
  - Overdue/released return confirmation submits `POST /api/v1/school/hostel/gate-passes/${pass.id}/return`.
- **Live E2E Multi-User Return Timestamp Status:** `PARTIALLY VERIFIED` (UI + domain logic tested; live PostgreSQL DB + Push notification verification blocked without live DB/runtime).
