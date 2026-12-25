# Phase 18 — Cross-Portal & Tenant Isolation Tests

**Scope:** Consistency between Guardian Portal, Hostel Warden, Receptionist / Security Guard Desk, and multi-branch/multi-school isolation.

---

## Verified Flows

| Flow ID | Actors Involved | Expected Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **X18-01** | Guardian (`visitors.request_pickup`) -> Gate Guard (`visitors.update`) | Verified guardian initiates pickup request (`createGuardianPickupRequest`); distinct Gate Guard sees readable student & guardian status and completes `releaseStudentPickup` -> `RELEASED` | `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **X18-02** | Admin/School revokes guardian pickup permission -> Gate Guard attempts release | Both backend `releaseStudentPickup()` (`403 GUARDIAN_NOT_AUTHORIZED`) and Web/Mobile UI (`REVOKED — HOLD` / disabled release button) block student handover | `tests/qa/phase18-security-guard-backend.test.ts`, `phase18-security-guard-web.test.tsx` | **PASS** |
| **X18-03** | Hostel Warden issues `HostelGatePass` -> Gate Guard scans `GATEPASS:` QR | Guard verifies valid branch-local pass (`verified: true`, `requiresStaffIdentityCheck: true`), sees hold if guardian is revoked (`verified: false`), and cannot scan across branches | `tests/qa/phase18-security-guard-backend.test.ts`, `apps/mobile/tests/phase18-security-guard-mobile.test.tsx` | **PASS** |
| **X18-04** | Receptionist checks in visitor -> Gate Guard verifies pass token & records exit | Opaque `VISITOR:<uuid>` token passes verification while active/unexpired, flags `EXPIRED` when overdue, and marks `CHECKED_OUT` on exit across API + Web/Mobile views | `tests/qa/phase18-security-guard-backend.test.ts`, `phase18-security-guard-web.test.tsx`, `phase18-security-guard-mobile.test.tsx` | **PASS** |
| **X18-05** | Multi-tenant & RBAC release gates | School/branch scoping enforced; unauthorized roles denied access | `vitest.security.config.ts` (**7 files, 40/40 PASS**), `phase18-security-guard-backend.test.ts` | **PASS** |
| **X18-06** | Live PostgreSQL multi-user session propagation | End-to-end live DB sync across Guardian Web, Front Office Web, and Android APK | Unavailable (Docker PostgreSQL & Android emulator absent) | **BLOCKED** |
