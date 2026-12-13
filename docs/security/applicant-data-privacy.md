# Applicant & Guardian Data Privacy

## Data Minimization & Segregation
1. **Restricted Field Blocklist**: `assertSafeAdmissionFormFields` blocks dynamic admission forms from creating sensitive government ID, financial account, medical diagnosis, or caste/religion keys.
2. **Database Isolation**: Private intake tables (`admission_applications`, `admission_application_documents`, `admission_enquiries`, `contact_enquiries`, `career_applications`, `alumni_registrations`) enforce PostgreSQL `FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id` and have zero public RLS policies.
3. **Designer & Platform Admin Privacy Barrier**: Platform CMS inspection (`listPlatformWebsiteCmsSummary` / `/admin/websites/[websiteId]/cms`) inspects only public website page structures and CMS entry metadata; private applicant PII, documents, and guardian enquiries are excluded by both RBAC permissions (`school.admission_applications.view`, `school.career_applications.view`) and query projections.
4. **Confidential Tracking Secrets**: Applicant tracking tokens are generated cryptographically (`randomBytes(24)`), stored only as SHA-256 digests (`tracking_token_hash`), compared with `timingSafeEqual`, and expire automatically (`tracking_expires_at`).
5. **Private File Downloads**: Uploaded birth certificates, report cards, and CVs cannot be requested from public asset endpoints; authenticated staff downloads require `school.admission_applications.view_documents` and log `PRIVATE_APPLICATION_DOCUMENT_ACCESSED` in `audit_logs`.
