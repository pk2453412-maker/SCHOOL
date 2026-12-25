# Phase 15 — Hostel Attendance Tests

## 1. Automated Verification Executed

1. **Web Night Attendance Confirmation & Batch Submission**
   - File: `apps/web/src/features/operations/HostelWardenWorkspace.test.tsx`
   - Case: `asks for confirmation and submits the selected night attendance observation`
   - Result: **PASS** — Selecting `PRESENT` opens an `alertdialog`; clicking `Confirm` posts `POST /api/v1/school/hostel/workspace/attendance` with `session: "NIGHT"`, `observations: [{ allocationId, status: "PRESENT", expectedVersion: 0 }]`.
2. **Read-Only Permission Isolation**
   - File: `apps/web/src/features/operations/HostelWardenWorkspace.test.tsx`
   - Case: `does not offer an attendance mutation in a view-only session`
   - Result: **PASS** — With `permissions: ["hostel.view"]`, resident list renders but attendance dropdown controls are omitted.
3. **Domain Schema & Session Separation Rules**
   - File: `packages/operations/tests/hostel-workspace.test.ts` & `packages/operations/tests/hostel-phase12.test.ts`
   - Cases:
     - `separates meal participation from roll call` — Rejects `session: "MESS"` in `hostelSessionSchema` (**PASS**)
     - `rejects duplicate residents in a batch` — Rejects duplicate `allocationId` observations in a batch (**PASS**)
     - `computes student presence priority accurately across absence, outpass, leave, present, pending` (**PASS**)
4. **Backend Exception & Leave Consistency Rules**
   - File: `tests/qa/phase12-hostel-backend.test.ts`
   - Cases: Rejects `ON_LEAVE` attendance status when no guardian-approved leave covers that date; rejects marking attendance with stale `expectedVersion` or when attendance is locked. (**PASS**)
5. **Mobile Attendance Rendering, QR Scan & Offline Draft Safety**
   - File: `apps/mobile/tests/phase12-hostel-workspace.test.tsx`
   - Cases:
     - Renders `HostelAttendanceRoute` and `HostelNightRollCallRoute` (**PASS**)
     - `scans student QR and records resident lookup state cleanly` — Triggers QR scan `"STUDENT:QR-101"`, resolves `Kabir Patel`, records lookup (**PASS**)
     - `prevents unsafe offline queuing for leave approvals & confidential records while preserving attendance drafts` — Allows `NIGHT` attendance draft queuing with `PENDING_SYNC` status (**PASS**)

## 2. Mobile API Contract Fixes Verified by Static Typecheck

- Removed invalid `"MESS"` session chip from `HostelAttendanceModuleScreen.tsx` so only `MORNING`, `AFTERNOON`, `EVENING`, `NIGHT`, `STUDY`, `SPECIAL` can be submitted.
- Replaced `"VERIFICATION_PENDING"` with valid `"UNKNOWN"` observation status (`Verification pending` label).
- Updated absence exception creation to submit `kind: "EXCEPTION"` with required `description` and overdue pass return action to call `POST /api/v1/school/hostel/gate-passes/${pass.id}/return`.
