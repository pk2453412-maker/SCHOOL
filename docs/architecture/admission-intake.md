# Online Admission Intake & Phase 17 Separation

## Pre-Enrollment Lifecycle
Phase 14 manages prospective admission enquiries (`admission_enquiries`) and multi-step online admission applications (`admission_applications` with `AdmissionApplicationWizard` -> Step 1 Student Info, Step 2 Guardian Info, Step 3 Residential Address, Step 4 Previous Education, Step 5 Document Upload, Step 6 Confirmation).

## Strict Boundary Against Phase 17 Enrollment
Phase 14 explicitly guarantees that online applications NEVER become live student enrollments automatically:
- **PostgreSQL Constraint**: `"admission_applications"` carries `CONSTRAINT "admission_applications_non_enrollment_check" CHECK ("enrollment_converted" = false)`.
- **Tracking Without Accounts**: Applicants receive a school-scoped sequential `referenceNumber` (generated cleanly via `nextTenantNumber`) plus a single-display random `trackingToken` (`SHA-256` hashed in `tracking_token_hash`, verified via `timingSafeEqual` on `/api/v1/public/applications/status`).
- **Staff Review Workflow**: Admissions staff inspect applications in `/portal/website/cms/admissions/applications/[id]` via `ApplicationDetail`, transition statuses through `isValidAdmissionStatusTransition`, record audit history in `admission_application_history`, and access uploaded documents exclusively through `/api/v1/school/cms/documents/[assetId]`.
- **Handoff Readiness**: `buildPhase17AdmissionHandoffPayload` shapes verified `ACCEPTED_FOR_NEXT_STEP` applications cleanly for future Phase 17 admissions conversion.
