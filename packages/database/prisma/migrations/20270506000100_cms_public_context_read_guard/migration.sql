-- Public site rendering uses the same tenant identity as the protected CMS.
-- Apply publication rules even when the permissive tenant policy matches.
DO $$
DECLARE
  cms_table TEXT;
BEGIN
  FOREACH cms_table IN ARRAY ARRAY[
    'public_school_profiles', 'public_staff_profiles', 'academic_programs',
    'public_facilities', 'public_achievements', 'public_testimonials',
    'school_notices', 'school_events', 'school_calendar_entries',
    'gallery_albums', 'public_videos', 'public_fee_information',
    'job_openings', 'alumni_profiles', 'public_downloads', 'disclosure_documents'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY public_context_approved_read ON %I AS RESTRICTIVE FOR SELECT TO arclivo_app
       USING (current_setting(''app.public_website_resolution'', true) IS DISTINCT FROM ''enabled''
         OR ("status" = ''APPROVED'' AND "archived_at" IS NULL))',
      cms_table
    );
  END LOOP;

  FOREACH cms_table IN ARRAY ARRAY[
    'cms_content_entries', 'cms_content_revisions', 'cms_approval_requests', 'cms_approval_history',
    'admission_applications', 'admission_application_documents', 'admission_application_history',
    'admission_enquiries', 'contact_enquiries', 'career_applications', 'alumni_registrations',
    'public_form_submissions'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY public_context_private_read ON %I AS RESTRICTIVE FOR SELECT TO arclivo_app
       USING (current_setting(''app.public_website_resolution'', true) IS DISTINCT FROM ''enabled'')',
      cms_table
    );
  END LOOP;
END $$;
