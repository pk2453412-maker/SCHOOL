# Phase 18 — Gate Pass Verification & Lifecycle Tests

**Scope:** `HostelGatePass` verification across Security/Front-Office QR scanning, Mobile read-only inspection, Web summary view, and Warden release/return boundary (`apps/web/src/server/operations/hostel.service.ts` + `apps/web/src/server/mobile/mobile-core.service.ts`).

---

## Test Cases & Evidence

| Case ID | Scenario | Expected Behavior | Verification Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| **GP-01** | Scan valid `GATEPASS:GP-2026-001` within authorized branch | `verifyMobileScannedCode` returns `kind: "GATE_PASS"`, `verified: true`, **`requiresStaffIdentityCheck: true`**, `studentName`, and explicit safety notice that QR never replaces ID inspection | `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **GP-02** | Scan `GATEPASS:GP-2026-001` whose linked guardian pickup authorization was revoked | Backend re-checks `StudentGuardianRelationship` (`isAuthorizedPickup: true`, `revokedAt: null`, `verifiedAt`) and returns **`verified: false`** | `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **GP-03** | Cross-branch gate pass scan (`Branch B` guard scanning `Branch A` pass) | Enforces branch isolation (`{ branchId: { in: branchIds } }`); returns `verified: false`, `record: null` | `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **GP-04** | Mobile QR scanner `GATEPASS:` flow & revoked indicator | Routes `GATEPASS:` scans to `expectedKind: "GATE_PASS"` and renders `"Authorization Revoked"` when `guardianAuthorizationValid === false` | `apps/mobile/tests/phase18-security-guard-mobile.test.tsx` | **PASS** |
| **GP-05** | Mobile expired approved Hostel Gate Pass display & detail sheet | Labels expired `APPROVED` passes as `"Pass Expired"` instead of `"APPROVED"` and opens read-only detail sheet reiterating Warden approval & ID check rules | `apps/mobile/tests/phase18-security-guard-mobile.test.tsx` | **PASS** |
| **GP-06** | Hostel Warden gate pass creation, release (`PICKUP_IDENTITY_MISMATCH`, expired pass, leave window guard) & return | Covered by `tests/qa/phase12-hostel-backend.test.ts` | **17 / 17 tests passed** | **PASS** |
| **GP-07** | Live Web `/portal/hostel/gate-passes` and PostgreSQL persistence | Live browser + PostgreSQL check | Unavailable (Docker DB absent) | **BLOCKED** |
