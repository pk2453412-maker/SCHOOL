# Phase 11 — Admission Manager feature inventory

Inventory is based on repository routes, permission registry, services, schemas, database models and automated tests. A listed route or model proves source availability, not a successful authenticated runtime flow.

## Staff surfaces

| Surface | Route / implementation | Existing behavior |
|---|---|---|
| Web overview | `/portal/admissions` | Shared school admissions intake view and configured session summary. |
| Web new admission | `/portal/admissions/new` | Delegates to the student admission wizard. |
| Web applications | `/portal/admissions/applications` | Redirects to the shared admissions overview. |
| Web application detail | `/portal/admissions/applications/[id]` | Shared review/detail surface. |
| Web enquiries | `/portal/admissions/enquiries` | Redirects to website CMS admission enquiries. |
| Web history | `/portal/admissions/history` | Recent converted student admissions. |
| Admission analytics | `/portal/analytics/admissions` | Shared admissions analytics route. |
| Android application list | `apps/mobile/app/(leadership)/admissions/index.tsx` | Search and status filters, detail navigation. |
| Android enquiry list | `apps/mobile/app/(leadership)/admissions/enquiries.tsx` | Status filters and permitted status advancement. |
| Android application detail | `apps/mobile/app/(leadership)/admissions/[id].tsx` | Review/reject and approved application conversion; attached-file names and history. |

The Android routes use shared leadership workspace components. Role access is controlled by Admission Manager capabilities and `school.admission_*` permissions. PWA admission functionality uses the website routes and service worker; there is no separate PWA admission implementation or offline draft store.

## Public admission and APIs

| Area | Source | Existing behavior / boundary |
|---|---|---|
| Public admissions page | Website page type `admissions` | Displays the selected admission configuration, enquiry form and status tracker. |
| Public application page | Website page type `online-application` (`/apply`) | Six-step applicant wizard and status tracker; now enabled in the Phase 11 page registry. |
| Public forms API | `/api/v1/public/forms/[formKey]`, `/submit`, `/upload` | Enquiry/application intake, private uploads, validation and anti-spam/rate limits. |
| Application status | `/api/v1/public/applications/status` | Reference plus private tracking token. |
| Staff application APIs | `/api/v1/school/cms/admission-applications/**` | List, detail, review, export. |
| Staff enquiry APIs | `/api/v1/school/cms/admission-enquiries` | List/create/status update. |
| Configuration and form APIs | `/admission-settings`, `/admission-forms` | Admission configuration and versioned form definitions. |
| Conversion and enrollment | `/api/v1/school/admissions/[id]/convert`, `/students/[id]/enroll` | Approved online application conversion and student enrollment services. |

## PostgreSQL records found

`AdmissionConfiguration`, `AdmissionFormDefinition`, `AdmissionApplication`, `AdmissionApplicationDocument`, `AdmissionApplicationHistory`, `AdmissionEnquiry`, `StudentAdmission`, `StudentEnrollment`, `StudentGuardian` and `StudentGuardianRelationship` support the portions listed above. `AdmissionApplicationDocument` has no admission-side verification status. No admission-specific payment ledger, interview, entrance-exam, merit-list or seat-allocation model was found in this path.

## Existing automated coverage

- CMS intake and wizard tests: `packages/cms/tests/phase14-cms-and-intake.test.tsx`.
- Website page registry and templates: `packages/website-builder/tests/registry-and-templates.test.tsx`.
- Student admission number, duplicate handling and document studio tests: `packages/students/tests/**`.
- Mobile role routing has admission permission checks; there is no dedicated end-to-end Admission Manager lifecycle test.

See [PLATFORM-COMPARISON.md](./PLATFORM-COMPARISON.md) and [MISSING-FEATURES.md](./MISSING-FEATURES.md) for the actual platform limits.
