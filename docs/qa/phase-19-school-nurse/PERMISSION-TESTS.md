# Phase 19 — Health & Medical Permission Tests

**Governing RBAC Rules Verified (`packages/permissions/src/registry/role-registry.ts`):**
- `students.view_sensitive`: Held ONLY by `SCHOOL_OWNER` and `SCHOOL_ADMIN`. Denied to `TEACHER`, `CLASS_TEACHER`, `RECEPTIONIST`, `FRONT_OFFICE_STAFF`, `ACCOUNTANT`, `STUDENT`, and `PARENT`.
- `employees.view_sensitive`: Held ONLY by `SCHOOL_OWNER`, `SCHOOL_ADMIN`, and `HR_MANAGER`. Denied to `TEACHER`, `LIBRARIAN`, `RECEPTIONIST`, `ACCOUNTANT`, and peers.
- `hostel.manage_sensitive`: Held ONLY by `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, and `HOSTEL_WARDEN` (scoped to assigned hostel/branch).
- **Nurse/Medical Custom Role Support:** Any school-configured Nurse custom role granted `students.view` + `students.view_sensitive` + `students.update` + `guardians.view` gains access strictly to student health alerts, allergies, blood group, dietary notes, and emergency contacts without gaining financial, disciplinary, or unrelated admin access.

---

## Executed RBAC Boundary Cases

| Case ID | Tested Boundary | Unauthorized Caller | Authorized Caller | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PERM-19-01** | Student health fields (`blood_group`, `medical_alert_summary`, `allergies_summary`, `dietary_notes`, `notes`) | `students.view` + `students.update` (all masked to `null`) | `students.view_sensitive` (full summary returned) | `tests/qa/phase19-health-privacy-backend.test.ts` | **PASS** |
| **PERM-19-02** | Modifying `medicalAlertSummary` / `allergiesSummary` / `dietaryNotes` | `students.update` alone -> `403 SENSITIVE_HEALTH_UPDATE_FORBIDDEN` | `students.update` + `students.view_sensitive` -> updated cleanly | `tests/qa/phase19-health-privacy-backend.test.ts` | **PASS** |
| **PERM-19-03** | Employee `blood_group`, `notes` & `emergencyContacts` (`P19-BUG-01`) | `employees.view` alone -> masked `null` / `[]` | `employees.view_sensitive` -> full profile & contacts | `tests/qa/phase19-health-privacy-backend.test.ts` | **PASS** |
| **PERM-19-04** | Confidential Hostel `MEDICAL` & `WELFARE` alerts/counts (`P19-BUG-02`) | `hostel.view` + `hostel.manage_operations` -> `PENDING_WELFARE` alert omitted | `hostel.manage_sensitive` -> `PENDING_WELFARE` alert included | `tests/qa/phase19-health-privacy-backend.test.ts` | **PASS** |
| **PERM-19-05** | Student self-service own profile summary | Linked `STUDENT` (`getOwnStudentProfile`) omits `medicalAlertSummary` | — | `apps/web/src/features/self-service/PersonalProfileService.test.ts` (2/2) | **PASS** |
| **PERM-19-06** | Core security & policy evaluator gate | Cross-tenant/policy checks | 7 files, 40/40 checks | `vitest.security.config.ts` | **PASS** |
