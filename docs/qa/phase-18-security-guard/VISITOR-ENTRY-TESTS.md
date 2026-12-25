# Phase 18 — Visitor Entry, Pass Verification & Exit Tests

**Scope:** Visitor check-in, opaque `passToken` generation, expiry handling, duplicate check prevention, QR verification, and checkout idempotency across backend, web, and mobile.

---

## Test Cases & Evidence

| Case ID | Scenario | Expected Behavior | Verification Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| **VIS-01** | Check in walk-in visitor (`Vikram Courier`) | Assigns `status: "CHECKED_IN"`, generates opaque UUID `passToken`, sets 12h `passExpiresAt`, enforces idempotency key conflict detection | `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **VIS-02** | Verify active `VISITOR:<uuid>` pass | Backend `verifyFrontOfficeVisitorPass` returns `{ verified: true, state: "ACTIVE" }` within school & branch scope | `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **VIS-03** | Verify expired `CHECKED_IN` pass (`passExpiresAt < now`) | Backend returns `{ verified: false, state: "EXPIRED" }`; Web Portal displays `"CHECKED_IN (EXPIRED)"` filter & status label and handles token verify response `"EXPIRED"` | `tests/qa/phase18-security-guard-backend.test.ts`, `tests/qa/phase18-security-guard-web.test.tsx` | **PASS** |
| **VIS-04** | Visitor check-out & post-checkout pass verification | `checkOutVisitor` updates `status: "CHECKED_OUT"`, sets `checkedOutAt` + audit event; subsequent `verifyFrontOfficeVisitorPass` returns `{ verified: false, state: "CHECKED_OUT" }`; Mobile scan shows `"Checked Out"` | `tests/qa/phase18-security-guard-backend.test.ts`, `apps/mobile/tests/phase18-security-guard-mobile.test.tsx` | **PASS** |
| **VIS-05** | Unrecognized pass token & untrusted URL/script QR payload | `verifyMobileScannedCode` blocks `https://` / `javascript:` schemes (`400 UNTRUSTED_QR_REJECTED`); non-matching pass displays `"Not Found"` on Mobile | `apps/web/src/server/mobile/mobile-core.service.test.ts` + `apps/mobile/tests/phase18-security-guard-mobile.test.tsx` | **PASS** |
| **VIS-06** | Mobile duplicate active check-in warning & confirmation checkout dialog | `findDuplicateActiveVisitor` detects active match and gates submission until confirmed; checkout uses `ConfirmationDialog` | `apps/mobile/tests/phase09-receptionist.test.tsx` | **PASS** |
| **VIS-07** | Live camera QR barcode scan on physical Android & PostgreSQL DB commit | Hardware camera preview + real DB row lock (`FOR UPDATE`) | Unavailable (`adb`/emulator and Docker DB absent) | **BLOCKED** |
