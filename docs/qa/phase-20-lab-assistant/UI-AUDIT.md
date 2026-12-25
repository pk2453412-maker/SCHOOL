# Phase 20 — UI & Responsive Layout Audit

**Platforms Audited:** Web & PWA (`apps/web/src/features/academics/components/AcademicFacultyAndFacilities.tsx`, `InventoryPortalSections.tsx`, `AssetsPortal.tsx`), Android (`apps/mobile`).

---

## 1. Website & PWA (`ClassroomManager`)
- **Specialized Lab Filtering:** Header summarizes total configured spaces alongside specialized lab count (`X total · Y labs`) and provides tactile filter buttons (`All Rooms`, `Laboratories`, `Classrooms & Halls`) wrapping cleanly with `flex-wrap`.
- **Visual Lab Badge:** Specialized rooms (`SCIENCE_LAB`, `COMPUTER_LAB`) highlight a `LAB` secondary badge alongside room seating capacity (`Cap X`), distinguishing lab capacity cleanly across mobile (`grid-cols-1`), tablet (`sm:grid-cols-2`), and desktop viewports.
- **Live Browser Screenshot Verification:** **BLOCKED** (Docker PostgreSQL unavailable).

## 2. Android App (`apps/mobile`)
- **Laboratory Subjects & Timetable Rooms:** `apps/mobile/app/(leadership)/academics/subjects.tsx` marks practical subjects with `" • Lab"`, and `apps/mobile/app/(leadership)/academics/timetable.tsx` displays room assignments (`room_code`) with horizontal class filter chips and error/retry states.
- **Physical Android Runtime:** **BLOCKED** (`adb`/Android emulator absent).
