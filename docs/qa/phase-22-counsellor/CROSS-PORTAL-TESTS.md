# Phase 22 — Cross-Portal Integration Tests

**Scope:** Shared appointment, enquiry follow-up, privacy redaction, and self-service contracts across Reception/Front-Office, Admissions, Student Profiles, Teachers, Parents/Students, and Hostel portals.

---

## 1. Cross-Portal Matrix

| Case ID | Source -> Target Workflow | Verified Contract | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **CS-XPORT-01** | **Web Front Office <-> Android Receptionist Appointments (`FrontOfficeAppointment`)** | Shared API (`POST/PATCH /api/v1/school/front-office/appointments`), shared timezone calculation (`getSchoolDateIso`), 30-min host conflict prevention, and `CONFIRMED -> CANCELLED` status parity across Web & Android | `tests/qa/phase22-counsellor-backend.test.ts`, `tests/qa/phase22-counsellor-appointments-web.test.tsx`, `apps/mobile/app/(receptionist)/appointments.tsx` | **PASS** |
| **CS-XPORT-02** | **Public Website Enquiry -> Mobile Leadership Admission Follow-Ups** | Web/CMS enquiry intake creates `AdmissionEnquiry`; Android `AdmissionEnquiriesScreen` updates status (`NEW..CLOSED`) & `followUpNotes` via `/api/v1/school/cms/admission-enquiries` | `tests/qa/phase22-counsellor-backend.test.ts`, `apps/mobile/tests/phase22-counsellor-mobile.test.tsx` | **PASS** |
| **CS-XPORT-03** | **Student Master Profile -> Student / Teacher Self-Service Portals** | Confidential `student_profiles.notes` and health summaries remain excluded from Student self-service (`student-portal.service.ts`) and Teacher student views (`teacher-portal.service.ts`) | `tests/qa/phase19-health-privacy-backend.test.ts` + service code audit | **PASS** |
| **CS-XPORT-04** | **Teacher Referral -> Counsellor Queue -> Parent Consent** | Dedicated teacher-to-counsellor referral & parent therapy consent workflows | Not implemented in product schema | **NOT APPLICABLE** |
| **CS-XPORT-05** | **Live end-to-end multi-user browser & Android emulator sync** | Real HTTP + DB cross-portal workflow | Unavailable (Docker PostgreSQL & `adb`/emulator absent) | **BLOCKED** |
