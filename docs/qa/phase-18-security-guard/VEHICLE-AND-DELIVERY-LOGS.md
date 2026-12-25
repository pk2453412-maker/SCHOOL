# Phase 18 — Vehicle, Staff Access & Delivery Logs

**Discovery Finding (`NOT APPLICABLE` in Security Guard / Front-Office Scope):**

Inspection of `packages/database/prisma/schema.prisma`, `packages/operations/src/front-office/index.ts`, `apps/web/src/server/operations/front-office.service.ts`, and `apps/mobile/app/(receptionist)/reports.tsx` confirms that the existing Arclivo School Cloud codebase does **not** implement:
- Gate vehicle entry/exit log tables or APIs (`VehicleLog` / `GateVehicleEntry`)
- Security guard staff gate-access logs
- Dedicated incoming/outgoing courier or parcel handover registers (explicitly noted as `UNAVAILABLE` in `apps/mobile/app/(receptionist)/reports.tsx` line 122)

**Note:** Transport fleet vehicles, driver pre-trip checklists, and student boarding are modeled separately under the Transport Driver / Transport Manager portal (`apps/web/src/server/operations/transport*.ts`, outside Security Guard / `FRONT_OFFICE_STAFF` permissions). Vendors or couriers arriving at the gate are logged using `FrontOfficeVisitor` (check-in/out with organization and purpose fields), which is verified in [VISITOR-ENTRY-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/VISITOR-ENTRY-TESTS.md).

**Status:** **NOT APPLICABLE** (features absent from the codebase; no unbacked endpoints fabricated).
