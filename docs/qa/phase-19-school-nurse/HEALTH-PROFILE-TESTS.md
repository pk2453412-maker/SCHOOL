# Phase 19 — Student & Staff Health Profiles, Allergies & Emergency Contacts Tests

**Scope:** Existing `StudentProfile` (`blood_group`, `medical_alert_summary`, `allergies_summary`, `dietary_notes`), `StudentEmergencyContact`, `EmployeeProfile` (`blood_group`), `EmployeeEmergencyContact`, and Hostel Mess `allergens`.

---

## Executed Test Cases

| Case ID | Scenario | Verification Target | Evidence / Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **HP-01** | Authorized student health profile read (`students.view` + `students.view_sensitive`) | `getStudentProfile` (`student-core.service.ts`) | Returns `blood_group` (`"O+"`), `medical_alert_summary` (`"Asthma inhaler required"`), `allergies_summary` (`"Peanuts"`), `dietary_notes` (`"No nuts"`) | **PASS** (`phase19-health-privacy-backend.test.ts`) |
| **HP-02** | Unauthorized student health read (`students.view` ONLY, lacking `students.view_sensitive`) | `getStudentProfile` (`student-core.service.ts`) | Masks `blood_group`, `medical_alert_summary`, `allergies_summary`, `dietary_notes`, and `notes` to `null` | **PASS** (`phase19-health-privacy-backend.test.ts`) |
| **HP-03** | Authorized vs unauthorized update of `medicalAlertSummary` / `allergiesSummary` / `dietaryNotes` | `updateStudentMasterRecord` (`student-core.service.ts`) | Throws `403 SENSITIVE_HEALTH_UPDATE_FORBIDDEN` without `students.view_sensitive`; persists cleanly when authorized | **PASS** (`phase19-health-privacy-backend.test.ts`) |
| **HP-04** | Web `StudentProfile` health card rendering & save | `StudentProfile.tsx` (`Personal Information`) | Hides health details & save button without `students.view_sensitive`; displays alerts/allergies/emergency contacts & sends `PATCH /api/v1/school/students/[id]` when authorized | **PASS** (`phase19-health-profile-web.test.tsx` 2/2) |
| **HP-05** | Android `StudentDetailScreen` health badges & empty suppression | `apps/mobile/app/(leadership)/students/[id].tsx` | Renders `ALERT`, `ALLERGY`, `B+`, and `Emergency Contacts` when authorized; omits health rows when backend returns nulls | **PASS** (`phase19-health-profile-mobile.test.tsx` 2/2) |
| **HP-06** | Employee `blood_group` & `emergencyContacts` RBAC masking (Fixed P19-BUG-01) | `getEmployeeFullProfile` (`hrms-employee.service.ts`) | Returns `blood_group: null`, `notes: null`, `emergencyContacts: []` without `employees.view_sensitive`; reveals with grant | **PASS** (`phase19-health-privacy-backend.test.ts`) |
| **HP-07** | Live PostgreSQL health profile persistence & private medical document vault | PostgreSQL DB & file upload preview | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
