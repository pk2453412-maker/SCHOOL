# Phase 22 — Referrals & Enquiry Follow-Up Tests

**Scope:** Clinical/academic student referrals between Teacher/Parent/Counsellor (`NOT APPLICABLE` — not in ERP schema) vs. Admissions guidance/enquiry follow-up pipeline (`AdmissionEnquiryStatus` & `updateAdmissionEnquiryStatus`).

---

## 1. Test Cases & Product Scope Audit

| Case ID | Scenario | Verified Behavior / Finding | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **CS-REF-01** | Teacher / Parent / Self student counselling referral queue | Audited `schema.prisma` & `erp-module-registry.ts`: no counselling referral models or workflows exist in product | Schema & navigation audit | **NOT APPLICABLE** |
| **CS-REF-02** | Admission enquiry follow-up persistence & cross-branch isolation (`updateAdmissionEnquiryStatus`) | Persists `FOLLOW_UP` + `followUpNotes` under `school.admission_enquiries.manage`; rejects out-of-branch/missing enquiries with `404 NOT_FOUND` | `tests/qa/phase22-counsellor-backend.test.ts` | **PASS** |
| **CS-REF-03** | Android admission enquiry follow-up sheet & `CLOSED` transition (`AdmissionEnquiriesScreen`) | Tapping enquiry opens Follow-Up sheet, captures `Follow-up Notes`, switches status to `CLOSED`, and sends `PATCH /api/v1/school/cms/admission-enquiries` | `apps/mobile/tests/phase22-counsellor-mobile.test.tsx` (`1/1 PASS`) | **PASS** |
| **CS-REF-04** | Live PostgreSQL enquiry audit & public CMS form intake | Real DB execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
