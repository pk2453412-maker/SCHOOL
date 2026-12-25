# Phase 20 — Lab Assistant Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 20 (Lab Assistant — Website + PWA + Android App)  
**Discovery Basis:** Inspection of `packages/permissions/src/registry/role-registry.ts`, `packages/database/prisma/schema.prisma`, `apps/web/src/server/academics/academics-timetable.service.ts`, `apps/web/src/server/operations/assets.service.ts`, `inventory.service.ts`, `examinations/`, and `apps/mobile/`.

---

## 1. Role & Laboratory Module Discovery

Audit of all 28 roles in `packages/permissions/src/registry/role-registry.ts` and `prisma/schema.prisma` establishes:
1. **No standalone `"LAB_ASSISTANT"` / `"LAB_TECHNICIAN"` role key** exists in the RBAC registry, nor are there dedicated lab-session booking, experiment preparation request, lab chemical handling, or lab-specific attendance models (`NOT APPLICABLE` — no unconfigured lab procedures invented).
2. **Laboratory, Equipment, Timetable & Practical Exam Workflows Actually Present in the Product:**

| Workflow Area | Schema / Service | Governing Permissions | Web / Mobile Surfaces |
| :--- | :--- | :--- | :--- |
| Specialized Laboratory Classrooms (`Classroom.roomType` = `SCIENCE_LAB` / `COMPUTER_LAB`) | `academics-structure.service.ts`, `AcademicFacultyAndFacilities.tsx` (`ClassroomManager`) | `academics.view`, `academics.manage_classrooms` | Web: `/portal/academics/classrooms` (filtered lab badge added in Phase 20) |
| Practical Timetable Periods & Lab Conflict Validation | `packages/academics/src/timetable/conflicts.ts`, `academics-timetable.service.ts` | `timetable.view`, `timetable.update`, `timetable.publish` | Web: `/portal/academics/timetables`, Mobile: `/(leadership)/academics/timetable.tsx` |
| Practical Subjects (`Subject.hasPractical`) | `academics-structure.service.ts`, `AcademicStructureManagers.tsx`, `subjects.tsx` | `academics.view`, `classes.view` / `subjects.*` | Web: `/portal/subjects`, Mobile: `/(leadership)/academics/subjects.tsx` |
| Lab Apparatus & Fixed Assets (`SchoolAsset`, `AssetAssignment`, `AssetWorkOrder`, `LABORATORY`) | `apps/web/src/server/operations/assets.service.ts` | `assets.view`, `assets.create`, `assets.assign`, `assets.manage_work_orders` (`ASSET_MANAGER`, `INVENTORY_MANAGER`) | Web: `/portal/assets`, Mobile: `/(inventory)/` |
| Lab Consumables & Department Stock Issue (`InventoryItem`, `InventoryBalance`, `InventoryIssueRequest`) | `apps/web/src/server/operations/inventory.service.ts` (`Laboratory equipment` category) | `inventory.view`, `inventory.issue`, `inventory.receive`, `inventory.transfer` (`INVENTORY_MANAGER`, `INVENTORY_CLERK`) | Web: `/portal/inventory`, Mobile: `/(inventory)/` |
| Practical Examination Components & Schedule Conflicts (`ExaminationComponent.kind = "PRACTICAL"`) | `packages/examinations/`, `exams-setup-schedule.service.ts`, `ExaminationRoom` | `examinations.*` (`EXAMINATION_CONTROLLER`, `TEACHER` marks entry) | Web: `/portal/examinations`, Mobile: `/(leadership)/examinations/` |
| Staff / Employee Self-Service | `/(employee)/*`, `/portal` self-service | `OWN` employee attendance/leave/assets | Web & Mobile |
