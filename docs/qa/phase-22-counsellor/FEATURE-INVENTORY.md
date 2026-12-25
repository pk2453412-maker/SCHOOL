# Phase 22 — Counsellor Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 22 (Target Portal: Counsellor — Website + PWA + Android App)  
**Discovery Basis:** Audit of `packages/permissions/src/registry/role-registry.ts`, `packages/database/prisma/schema.prisma`, `apps/web/src/**`, and `apps/mobile/**`.

---

## 1. Role & Module Discovery Summary

Audit of all 28 default role templates in `packages/permissions/src/registry/role-registry.ts` and all Prisma models in `packages/database/prisma/schema.prisma` confirms:
1. **No standalone `COUNSELLOR` or `COUNSELOR` role key** exists in the RBAC registry.
2. **No clinical counselling workspaces, psychiatric/psychological assessments, therapy treatment plans, teacher/student clinical referral queues, or group counselling workshop modules** exist in the codebase (`NOT APPLICABLE` — no unconfigured counselling or clinical features were invented).
3. **Counselling-Adjacent Workflows Actually Implemented in the Product:**

| Domain / Capability | Prisma Models / Services | Governing Permissions | Website / PWA & Android Surfaces |
| :--- | :--- | :--- | :--- |
| **Front Office & Host Appointments** | `FrontOfficeAppointment` (`AppointmentStatus`: `REQUESTED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), `front-office.service.ts` | `visitors.view`, `visitors.create`, `visitors.update` | Web: `/portal/front-office` (`FrontOfficePortal.tsx`, enhanced in Phase 22); Mobile: `/(receptionist)/appointments.tsx` |
| **Confidential Student Profile Notes & Health/Sensitive Data** | `StudentProfile.notes`, `medical_alert_summary`, `allergies_summary`, `dietary_notes`, `student-core.service.ts` | `students.view` + **`students.view_sensitive`** | Web: `/portal/students/[studentId]` (`StudentProfile.tsx`); Mobile: `/(leadership)/students/[id].tsx` |
| **Hostel Confidential Welfare & Discipline Cases** | `HostelWorkspaceRecord` (`kind: "WELFARE" | "DISCIPLINE" | "MEDICAL" | "COMPLAINT"`, `confidential: true`), `hostel-workspace.service.ts` | **`hostel.manage_sensitive`** / `hostel.manage_complaints` | Web: `/portal/hostel` (`HostelWardenWorkspace.tsx`); Mobile: `/(roles)/hostel-*` |
| **Admission Enquiry Follow-Ups & Parent Guidance Intake** | `AdmissionEnquiry` (`AdmissionEnquiryStatus`: `NEW -> CONTACTED -> FOLLOW_UP -> INTERESTED -> CONVERTED_TO_APPLICATION | CLOSED`, `follow_up_notes`), `admissions-intake.service.ts` | `school.admission_enquiries.view`, `school.admission_enquiries.manage` | Web: `/portal/admissions`; Mobile: `/(leadership)/admissions/enquiries.tsx` (**enhanced in Phase 22** with follow-up notes & status modal) |
| **Employee Self-Service Workspace** | `employee-account-links`, `EmployeeDailyAttendance`, `LeaveApplication`, `self-service.service.ts` | Authenticated linked staff member | Web: `/portal/my-workspace` / self-service; Mobile: `/(employee)/*` |
