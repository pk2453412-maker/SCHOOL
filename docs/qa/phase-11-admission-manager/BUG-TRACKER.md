# Phase 11 bug tracker

| ID | Finding | Priority | Status | Fix / evidence |
|---|---|---:|---|---|
| ADM-01 | Public `online-application` page type was excluded from the Phase 11 website builder registry. | High | Fixed | Enabled the existing page type; registry test asserts support. |
| ADM-02 | Public form used a fallback academic session/class and could submit when admissions were closed or the class was not configured. | Critical | Fixed in source | Removed the fabricated session/class fallback; server now checks session, `is_open`, school-local date window and configured class. Unit helper tests cover window boundaries. No DB integration run. |
| ADM-03 | Public wizard advanced through required sections without validation. | High | Fixed | Step validation now blocks missing student, guardian and address data; CMS component regression test covers blocking and navigation. |
| ADM-04 | Public upload selections could exceed the six-document intake schema limit. | Medium | Fixed | Wizard enforces the remaining six-file allowance and retains successful files when a later upload fails. |
| ADM-05 | Duplicate key omitted DOB/guardian identity and concurrent identical submissions could race the lookup. | High | Fixed in source | Key includes DOB, normalized guardian name/email, phone, session, class and branch; advisory transaction lock serializes the lookup/insert. DB race test not run. |
| ADM-06 | Branch-scoped managers could receive school-wide application/enquiry/form data after permission authorization. | Critical | Fixed in source | Service queries now apply branch scope; detail/review/export/document access are scoped. Authenticated branch test not run. |
| ADM-07 | Admission configurations were unique only by school/session, preventing separate branch settings; update omitted branch id. | High | Migration added | Added separate school-wide/branch partial unique indexes and branch-aware save logic. Migration not applied. |
| ADM-08 | Review status read/update had no row lock, so concurrent review actions could validate the same old status. | High | Fixed in source | Review now selects the application `FOR UPDATE`; DB concurrency test not run. |
| ADM-09 | New form versions deactivated forms across other sessions/branches. | High | Fixed in source | Version counting and deactivation are limited to the selected session/branch. DB integration not run. |
| ADM-10 | Admission list/config/form query failures were converted into empty lists, masking DB errors as “no records.” | Medium | Fixed in source | Removed empty-list fallbacks from admission config, form definitions, applications and enquiries. API runtime not run. |
| ADM-11 | Conversion accepted a different branch from the applicant’s configured preferred branch. | High | Fixed in source | Conversion now rejects a branch mismatch; integration test not run. |
| ADM-12 | Document verification, admission fees, draft resume, interview/exam and parent login flows are absent in the inspected admission path. | High | Open / feature gap | Documented in `MISSING-FEATURES.md`; no dummy flows added. |

No production records were created or changed. Runtime findings remain unverified until the isolated QA database and authenticated synthetic school are available.
