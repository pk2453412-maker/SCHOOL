# Phase 25 — Public Enquiry & Admission Form Integration Tests

**Scope:** `apps/web/src/app/api/v1/public/forms/[formKey]/submit/route.ts`, `admissions-intake.service.ts`, and cross-portal reception in Android `AdmissionEnquiriesScreen`.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Verified Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **PW-ENQ-01** | Public form submission host resolution (`POST /api/v1/public/forms/[formKey]/submit`) | Rejects unknown/unverified host (`resolveVerifiedPublicSchoolContext() === null`) with `404 UNKNOWN_SCHOOL_HOST`; routes verified host submission strictly with resolved `ctx.schoolId` (`201`) | `tests/qa/phase25-website-backend.test.ts` (`3/3 PASS`) | **PASS** |
| **PW-ENQ-02** | Received enquiry follow-up in ERP (`updateAdmissionEnquiryStatus` & Android `(leadership)/admissions/enquiries.tsx`) | Verified follow-up notes & status workflow without exposing internal admission records back to public forms (Phase 22 verified) | `tests/qa/phase22-counsellor-backend.test.ts`, `apps/mobile/tests/phase22-counsellor-mobile.test.tsx` | **PASS** |
| **PW-ENQ-03** | Live PostgreSQL enquiry insert from public domain page -> admin notification -> portal list | End-to-end DB + HTTP workflow | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
