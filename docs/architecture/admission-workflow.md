# Phase 17 Architecture — Student Admission & Application Conversion Workflow

## Unified Intake-to-Enrollment Pipeline
Phase 17 connects Phase 14 public website intake (`admission_applications` and `admission_enquiries`) directly to permanent student creation without duplicating forms or storage.

1. **Public Website Intake (Phase 14)**: Applicants submit to `admission_applications` with `enrollment_converted = false`.
2. **Staff Review**: Reviewers transition eligible applications to `ACCEPTED_FOR_NEXT_STEP` via `/portal/website/cms/admissions/applications`.
3. **Atomic Conversion (`convertOnlineApplicationToStudent`)**:
   - Locks `admission_applications` (`FOR UPDATE`) and verifies `status === 'ACCEPTED_FOR_NEXT_STEP'`.
   - Enforces `student_admissions_source_app_unique` (`UNIQUE (school_id, source_application_id)`) and `enrollment_converted` check to prevent duplicate conversion on concurrent double-clicks.
   - Reserves `activeStudents` capacity atomically (`pg_advisory_xact_lock`).
   - Allocates a concurrency-safe admission number using `nextTenantNumber` (`number_series`) honoring configurable school `admission_number_configs` (`prefix`, `include_year`, `padding`, `starting_number`).
   - Creates `students`, `student_profiles`, `student_addresses`, `student_previous_education`, `student_guardians`, `student_guardian_relationships`, migrates `admission_application_documents` into `student_documents`, creates `student_admissions` (`ONLINE_CONVERSION`) + `student_enrollments`, sets `enrollment_converted = true`, and commits usage.

## 8-Step Walk-In Admission Wizard
Authorized staff use `/portal/students/new` (`StudentAdmissionWizard`) to record Admission Info, Student Info, Guardian Info, Address Info, Previous Education, Documents note, Enrollment Placement, and Review & Duplicate Verification. Multi-signal duplicate matching (`findDuplicateStudentCandidates`) checks admission number, legacy ID, normalized name + DOB, and normalized name + guardian phone without auto-merging records.
