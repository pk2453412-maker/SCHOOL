# Phase 21 — UI & Responsive Layout Audit

**Platforms Audited:** Web & PWA (`ClassroomManager`, `StudentProfile`, `SchoolCmsPortalClient`, `InventoryPortalSections`), Android (`apps/mobile/app/(leadership)/students/[id].tsx`, `InventoryMoreAndAccountScreen.tsx`).

---

## 1. Website & PWA UI
- **Sports Facilities View (`ClassroomManager`):** Displays explicit counts (`3 total · 1 labs · 1 sports`) and tactile filter controls (`All Rooms`, `Laboratories`, `Sports Facilities`, `Classrooms & Halls`) wrapping cleanly across small and large screens. Each sports ground/court renders a `SPORTS` badge alongside capacity (`Cap X`).
- **Live Browser & PWA Layout Testing:** **BLOCKED** (Docker PostgreSQL engine unavailable on host).

## 2. Android App (`apps/mobile`)
- **Sports Achievement Certificates (`students/[id].tsx`):** Certificate drafting sheet now exposes `SPORTS ACHIEVEMENT` cleanly via `FilterChip` grid and renders `SPORTS_ACHIEVEMENT` + serial number in the student's `Documents` card.
- **Sports Equipment Wing (`InventoryMoreAndAccountScreen.tsx`):** `targetModule: "SPORTS"` (`"Sports Equipment"`) selectable via `SelectInput`.
- **Android Hardware / Safe-Area Runtime:** **BLOCKED** (`adb`/emulator unavailable).
