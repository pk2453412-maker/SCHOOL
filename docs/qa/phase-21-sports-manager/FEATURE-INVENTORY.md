# Phase 21 — Sports Manager Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 21 (Sports Manager — Website + PWA + Android App)  
**Discovery Basis:** Audit of `packages/permissions/src/registry/role-registry.ts`, `packages/database/prisma/schema.prisma`, `apps/web/src/server/**`, `apps/web/src/features/**`, and `apps/mobile/**`.

---

## 1. Role & Sports Module Discovery

Audit of all 28 roles in `packages/permissions/src/registry/role-registry.ts` and all tables in `packages/database/prisma/schema.prisma` confirms:
1. **No standalone `"SPORTS_MANAGER"` or `"COACH"` role key** exists in Arclivo School Cloud, nor are there sports team rosters, league fixtures, tournament bracket/scoring tables, or sports-practice attendance logs (`NOT APPLICABLE` — no unconfigured sports rules or synthetic models invented).
2. **Sports-Related Modules Actually Implemented in the ERP Product:**

| Module / Capability | Prisma Models / Services | Governing Permissions | Web & Mobile Surfaces |
| :--- | :--- | :--- | :--- |
| Sports Facilities & Timetable Slots | `Classroom` (`ClassroomType.SPORTS_FACILITY`), `PeriodSlotType.SPORTS`, `validateTimetableVersion` | `academics.view`, `timetable.view` / `update` / `publish` | Web: `/portal/academics/classrooms` (`ClassroomManager`), `/portal/academics/timetables`; Mobile: `/(leadership)/academics/timetable.tsx` |
| Sports Equipment & Stock Category | `InventoryManagerRecord` / `InventoryItem` (`"Sports equipment"`, `targetModule: "SPORTS"`), `SchoolAsset` (`assets.service.ts`) | `inventory.view` / `issue`, `assets.view` / `assign` / `manage_work_orders` | Web: `/portal/inventory`, `/portal/assets`; Mobile: `InventoryMoreAndAccountScreen.tsx` (`SPORTS`) |
| Student Sports Achievement Certificates | `StudentCertificate` (`StudentCertificateType.SPORTS_ACHIEVEMENT`), `student-docs-cards-certs.service.ts` | `students.view`, `students.approve_certificate`, `students.issue_certificate` | Web: Student Profile Studio (`/portal/students/[id]`); Mobile: `/(leadership)/students/[id].tsx` (**updated in Phase 21**) |
| Public Sports Achievements & Sports Events (CMS & Calendar) | `PublicAchievement` (`category`), Public `Events` (`SPORTS` type), `AcademicCalendar` (`SPORTS` / `ACTIVITY`), `apps/web/src/server/cms/cms.service.ts` | `school.cms.content.*`, `school.cms.events.*`, `academics.manage_calendar` | Web: School CMS portal (`/portal/cms/*`) & Academics Calendar |
| Hostel Sports / Extracurricular Activity Log | `HostelWorkspaceRecord` (`kind: "ACTIVITY"`) | `hostel.manage_operations` | Web & Mobile Hostel Operations |
