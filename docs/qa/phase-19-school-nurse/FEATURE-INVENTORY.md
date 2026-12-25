# Phase 19 — School Nurse / Medical Staff Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 19 (School Nurse / Medical Staff — Website + PWA + Android App)  
**Discovery Basis:** Complete codebase scan across `packages/permissions/src/registry/role-registry.ts`, `packages/database/prisma/schema.prisma`, `apps/web/src/**`, `apps/mobile/**`, and `packages/*`.

---

## 1. Role & Clinical Module Discovery

Audit of all 28 role definitions in `packages/permissions/src/registry/role-registry.ts` and all routes in `apps/web/src/features/navigation/erp-module-registry.ts` establishes:
1. **No standalone `NURSE` / `MEDICAL_STAFF` role key** exists in the RBAC registry.
2. **No clinic/sick-bay visits, clinical diagnosis/first-aid registers, medication administration, vaccination/screening, or medical-supply inventory modules** exist in the Prisma schema or UI (`NOT APPLICABLE` — per Phase 19 scope rules, no unrequested clinical systems were fabricated).
3. **Health, Allergy, Medical Alert, Welfare & Emergency Features Actually Present in the Product:**

| Domain Area | Schema / Service | Governing Permissions | Web / Mobile Surfaces |
| :--- | :--- | :--- | :--- |
| Student Health Profile & Emergency Contacts | `StudentProfile` (`blood_group`, `medical_alert_summary`, `allergies_summary`, `dietary_notes`), `StudentEmergencyContact`, `student-core.service.ts` | Read: `students.view` + **`students.view_sensitive`** (`SCHOOL_OWNER`, `SCHOOL_ADMIN`), Contacts: `guardians.view`; Update: `students.update` + `students.view_sensitive` | Web: `/portal/students/[studentId]` (`StudentProfile.tsx`); Mobile: `/(leadership)/students/[id].tsx` |
| Employee Blood Group & Emergency Contacts | `EmployeeProfile.blood_group`, `EmployeeEmergencyContact`, `hrms-employee.service.ts` | Read: `employees.view` + **`employees.view_sensitive`** (`SCHOOL_OWNER`, `SCHOOL_ADMIN`, `HR_MANAGER`) | Web HRMS employee profile |
| Hostel Confidential Medical / Welfare / Allergens & Emergency Center | `HostelWorkspaceRecord` (`MEDICAL`, `WELFARE`, `EMERGENCY`), Mess `allergens`, `hostel-workspace.service.ts` | `MEDICAL` / `WELFARE`: **`hostel.manage_sensitive`**; `EMERGENCY`: `hostel.manage_residents` (`SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, `HOSTEL_WARDEN`) | Web: `HostelWardenWorkspace.tsx`; Mobile: `HostelOperationsPart1.tsx` & `HostelOperationsPart2.tsx` (`/(roles)/hostel-safety`) |
| Emergency School Broadcasts & Transport Medical Fitness / Alerts | `school.communication.send_emergency`; `TransportDriver.medicalFitnessStatus`, `TransportEmergencyAlert` (`MEDICAL_EMERGENCY`) | `school.communication.send_emergency`; `transport.view` / `transport.manage_incidents` | Communication portal & Transport portal (`TransportManager` / `TransportDriver`) |
| Student Self-Service Privacy Boundary | `apps/web/src/server/workspace/self-service.service.ts` (`getOwnStudentProfile`) | Linked `STUDENT` account | Excludes `medicalAlertSummary` from general student summary (`PersonalProfileService.test.ts` verified) |
