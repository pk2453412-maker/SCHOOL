# CMS PostgreSQL Content Model

## Migration & Multi-Tenant Guarantees
Defined in `packages/database/prisma/schema.prisma` and migrated via `packages/database/prisma/migrations/20261216000100_school_cms_and_applications/migration.sql`.

Every CMS and intake table uses:
- UUID primary keys (`@db.Uuid`)
- Non-null `"school_id"` tenant columns and composite keys (`UNIQUE ("id", "school_id")`) for cross-table integrity
- PostgreSQL `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` scoped by `current_setting('app.current_school_id', true)`
- Explicit public-read RLS policies requiring `app.public_website_resolution = 'enabled'`, `"status" = 'APPROVED'`, and `"archived_at" IS NULL` ONLY on public catalog tables — private intake tables (`admission_applications`, `admission_enquiries`, `contact_enquiries`, `career_applications`, `alumni_registrations`) never receive public `SELECT` policies.

## Model Groups
- **Core Content & Approval Ledger**: `cms_content_entries`, `cms_content_revisions`, `cms_content_categories`, `cms_content_tags`, `cms_approval_requests`, `cms_approval_history`
- **Structured Public Collections**: `public_school_profiles`, `public_staff_profiles`, `academic_programs`, `public_facilities`, `school_notices`, `school_events`, `school_calendar_entries`, `gallery_albums`, `gallery_items`, `public_videos`, `public_achievements`, `public_testimonials`, `public_fee_information`, `public_downloads`, `disclosure_categories`, `disclosure_documents`, `job_openings`, `alumni_profiles`, `publication_consent_records`
- **Public Intake & Pre-Enrollment Admissions**: `admission_configurations`, `admission_form_definitions`, `admission_applications` (with `CHECK ("enrollment_converted" = false)`), `admission_application_documents`, `admission_application_history`, `admission_enquiries`, `contact_enquiries`, `career_applications`, `alumni_registrations`, `public_form_definitions`, `public_form_submissions`
