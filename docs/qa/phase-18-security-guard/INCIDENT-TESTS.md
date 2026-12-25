# Phase 18 — Security Incidents, Patrols & Emergency Logs

**Discovery Finding (`NOT APPLICABLE` in Security Guard / Front-Office Scope):**

Inspection of `packages/database/prisma/schema.prisma` and `packages/permissions/src/registry/permission-registry.ts` shows:
- `PlatformIncident` / `IncidentUpdate` (line 2281): SaaS platform engineering incident tracking (`platform.security.*`), scoped strictly to `PLATFORM` operators.
- `TransportIncidentReport` (line 14198): Vehicle breakdown / accident / route incident reporting scoped to `TRANSPORT_DRIVER` & `TRANSPORT_MANAGER`.
- `MobileSecurityEvent` (line 18386): System telemetry for rejected QR payloads / tampering events (populated automatically when `verifyMobileScannedCode` blocks untrusted `javascript:`/`https://` QR URLs — verified in `apps/web/src/server/mobile/mobile-core.service.test.ts` and fixed in `mobile-core.service.ts`).
- Dedicated **Security Guard Campus Patrol / Gate Incident / SOS Emergency Alert** forms, workflows, and DB tables do **not** exist in the current school ERP portal or `FRONT_OFFICE_STAFF` / `RECEPTIONIST` permissions.

**Verified Security Guard Safety Boundary Related to QR Tampering:**
- `verifyMobileScannedCode()` rejects untrusted URLs/scripts (`https://`, `http://`, `javascript:`, `file:`, `data:`, `intent:`) with `400 UNTRUSTED_QR_REJECTED` and records a `MobileSecurityEvent`. Verified in [mobile-core.service.test.ts](file:///C:/Users/i-Windows/Documents/BOT/apps/web/src/server/mobile/mobile-core.service.test.ts).

**Campus Patrol / Manual Incident Desk Status:** **NOT APPLICABLE** (not present in existing ERP product).
