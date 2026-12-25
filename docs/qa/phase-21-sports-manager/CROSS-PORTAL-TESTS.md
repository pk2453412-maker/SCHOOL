# Phase 21 — Cross-Portal & Shared Workflow Tests

**Scope:** Integration points where sports facilities, equipment, achievements, and notices cross between Academics, Inventory/Assets, Student Records, Hostel Recreation, CMS, and Mobile portals.

---

## 1. Cross-Portal Workflow Verification

| Case ID | Source -> Target Workflow | Verified Contract | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SP-XPORT-01** | **Academics (`ClassroomManager`) <-> Timetable (`validateTimetableVersion`)** | `SPORTS_FACILITY` rooms defined/filtered in Academics Web UI are validated as `roomType: "SPORTS_FACILITY"` slots (`PeriodSlotType.SPORTS`) against room double-booking (`ROOM_OVERLAP`) and group capacity (`ROOM_CAPACITY_EXCEEDED`) | `tests/qa/phase21-sports-facilities-web.test.tsx`, `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-XPORT-02** | **Student Records (Web <-> Android)** | `SPORTS_ACHIEVEMENT` enum in Prisma schema and `@arclivo/students` is now aligned with Android's `STUDENT_CERT_TYPES` in `apps/mobile/app/(leadership)/students/[id].tsx`, enforcing the shared `DRAFT -> APPROVED -> ISSUED` lifecycle | `apps/mobile/tests/phase21-sports-mobile.test.tsx`, `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-XPORT-03** | **Inventory & Assets (`SPORTS` target module <-> Asset Work Orders)** | Selecting `targetModule: "SPORTS"` (`"Sports Equipment"`) on mobile or managing assets on web shares `inventory.service.ts` & `assets.service.ts`; damaged/under-maintenance items cannot be issued across portals | `apps/mobile/src/features/inventory/screens/InventoryMoreAndAccountScreen.tsx`, `tests/qa/phase20-lab-assistant-backend.test.ts`, `tests/qa/phase16-inventory-backend.test.ts` | **PASS** |
| **SP-XPORT-04** | **Public CMS & Calendar (`PublicAchievement` / `SPORTS` Events <-> Parent/Student Feeds)** | Draft vs published boundary prevents unapproved sports achievements/events from appearing before publication (`'DRAFT'::"CmsContentStatus"` default in `cms.service.ts`) | Code audit of `apps/web/src/server/cms/cms.service.ts` | **PARTIALLY VERIFIED** (live DB blocked) |
| **SP-XPORT-05** | **Team Coach Roster <-> Guardian Consent <-> Parent Portal** | End-to-end team/coach/fixture notifications | Not implemented in product schema | **NOT APPLICABLE** |
| **SP-XPORT-06** | **Live end-to-end browser + Android device sync via local API server** | Live E2E runtime verification | Unavailable (Docker PostgreSQL & Android `adb`/emulator absent) | **BLOCKED** |
