-- Phase 14: School Website CMS, 26 Public Page Collections, Approvals & Intake Applications

ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'DOWNLOADS';
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'DISCLOSURES';
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'VIDEOS';
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'WEBSITE_CMS';

CREATE TYPE "CmsContentStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'ARCHIVED');
CREATE TYPE "AdmissionEnquiryStatus" AS ENUM ('NEW', 'CONTACTED', 'FOLLOW_UP', 'INTERESTED', 'CONVERTED_TO_APPLICATION', 'CLOSED');
CREATE TYPE "AdmissionApplicationStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFORMATION_REQUIRED', 'SHORTLISTED', 'ACCEPTED_FOR_NEXT_STEP', 'REJECTED', 'WITHDRAWN', 'ARCHIVED');
CREATE TYPE "ContactEnquiryStatus" AS ENUM ('NEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TYPE "CareerApplicationStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'ARCHIVED');

CREATE TABLE "cms_content_entries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "module_key" VARCHAR(60) NOT NULL,
  "slug" VARCHAR(140),
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "title" VARCHAR(240) NOT NULL,
  "summary" VARCHAR(800),
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "current_version" INTEGER NOT NULL DEFAULT 1,
  "payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_by" UUID,
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_content_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_content_entries_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "cms_content_entries_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "cms_content_entries_lookup_idx" ON "cms_content_entries"("school_id", "module_key", "status", "locale");
CREATE INDEX "cms_content_entries_slug_idx" ON "cms_content_entries"("school_id", "slug");

CREATE TABLE "cms_content_revisions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "entry_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "status" "CmsContentStatus" NOT NULL,
  "change_summary" VARCHAR(300),
  "snapshot" JSONB NOT NULL,
  "author_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_content_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_content_revisions_unique" UNIQUE ("school_id", "entry_id", "version"),
  CONSTRAINT "cms_content_revisions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "cms_content_revisions_entry_fkey" FOREIGN KEY ("entry_id", "school_id") REFERENCES "cms_content_entries"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "cms_content_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "module_key" VARCHAR(60) NOT NULL,
  "slug" VARCHAR(80) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_content_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_content_categories_unique" UNIQUE ("school_id", "module_key", "slug"),
  CONSTRAINT "cms_content_categories_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "cms_content_tags" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "slug" VARCHAR(80) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_content_tags_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_content_tags_unique" UNIQUE ("school_id", "slug"),
  CONSTRAINT "cms_content_tags_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "cms_approval_requests" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "entry_id" UUID NOT NULL,
  "target_version" INTEGER NOT NULL,
  "requested_by_user_id" UUID NOT NULL,
  "assigned_reviewer_id" UUID,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'IN_REVIEW',
  "comment" VARCHAR(1000),
  "decided_by_user_id" UUID,
  "decided_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_approval_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_approval_requests_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "cms_approval_requests_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "cms_approval_requests_entry_fkey" FOREIGN KEY ("entry_id", "school_id") REFERENCES "cms_content_entries"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "cms_approval_history" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "approval_request_id" UUID NOT NULL,
  "from_status" "CmsContentStatus" NOT NULL,
  "to_status" "CmsContentStatus" NOT NULL,
  "actor_user_id" UUID,
  "note" VARCHAR(1000),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_approval_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_approval_history_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "cms_approval_history_req_fkey" FOREIGN KEY ("approval_request_id", "school_id") REFERENCES "cms_approval_requests"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "public_school_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "introduction" TEXT NOT NULL,
  "history" TEXT,
  "mission" TEXT,
  "vision" TEXT,
  "values" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "motto" VARCHAR(240),
  "establishment_year" SMALLINT,
  "education_board" VARCHAR(160),
  "approved_affiliation_text" VARCHAR(400),
  "affiliation_verified" BOOLEAN NOT NULL DEFAULT false,
  "campus_summary" TEXT,
  "educational_philosophy" TEXT,
  "public_email" VARCHAR(200),
  "public_phone" VARCHAR(40),
  "public_address" VARCHAR(400),
  "office_hours" VARCHAR(200),
  "archived_at" TIMESTAMPTZ(3),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_school_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_school_profiles_unique" UNIQUE ("school_id", "locale"),
  CONSTRAINT "public_school_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_staff_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "profile_group" VARCHAR(32) NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "designation" VARCHAR(160) NOT NULL,
  "department" VARCHAR(120),
  "subject_specialization" VARCHAR(200),
  "qualifications" VARCHAR(300),
  "experience_summary" VARCHAR(300),
  "biography" TEXT,
  "public_message" TEXT,
  "photo_asset_id" UUID,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_visible" BOOLEAN NOT NULL DEFAULT true,
  "linked_employee_ref" VARCHAR(80),
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_staff_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_staff_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "public_staff_profiles_idx" ON "public_staff_profiles"("school_id", "profile_group", "status", "display_order");

CREATE TABLE "academic_programs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "category" VARCHAR(40) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "subtitle" VARCHAR(200),
  "grade_range" VARCHAR(120),
  "description" TEXT NOT NULL,
  "subjects" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "document_asset_id" UUID,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "academic_programs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_programs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_facilities" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "name" VARCHAR(200) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "description" TEXT NOT NULL,
  "services" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "image_asset_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_visible" BOOLEAN NOT NULL DEFAULT true,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_facilities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_facilities_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_achievements" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "title" VARCHAR(220) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "description" TEXT NOT NULL,
  "achieved_on" DATE,
  "awarding_organization" VARCHAR(200),
  "image_asset_id" UUID,
  "document_asset_id" UUID,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_achievements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_achievements_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_testimonials" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "content" TEXT NOT NULL,
  "author_name" VARCHAR(120) NOT NULL,
  "relationship" VARCHAR(120) NOT NULL,
  "photo_asset_id" UUID,
  "rating" SMALLINT,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "genuine_consent_verified" BOOLEAN NOT NULL DEFAULT false,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_testimonials_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_testimonials_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "school_notices" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "title" VARCHAR(220) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "summary" VARCHAR(600) NOT NULL,
  "content" JSONB NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  "starts_at" TIMESTAMPTZ(3),
  "expires_at" TIMESTAMPTZ(3),
  "attachment_asset_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "is_visible" BOOLEAN NOT NULL DEFAULT true,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_notices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_notices_slug_unique" UNIQUE ("school_id", "slug"),
  CONSTRAINT "school_notices_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "school_notices_idx" ON "school_notices"("school_id", "status", "category", "featured", "created_at");

CREATE TABLE "school_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "title" VARCHAR(220) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "summary" VARCHAR(600) NOT NULL,
  "description" JSONB NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "start_at" TIMESTAMPTZ(3) NOT NULL,
  "end_at" TIMESTAMPTZ(3),
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "venue" VARCHAR(200),
  "cover_asset_id" UUID,
  "gallery_album_id" UUID,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_events_slug_unique" UNIQUE ("school_id", "slug"),
  CONSTRAINT "school_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "school_events_idx" ON "school_events"("school_id", "status", "start_at");

CREATE TABLE "school_calendar_entries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "title" VARCHAR(200) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "entry_date" DATE NOT NULL,
  "end_date" DATE,
  "description" VARCHAR(800),
  "is_all_day" BOOLEAN NOT NULL DEFAULT true,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "school_calendar_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_calendar_entries_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "gallery_albums" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "title" VARCHAR(200) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "description" VARCHAR(1000),
  "category" VARCHAR(40) NOT NULL,
  "cover_asset_id" UUID,
  "event_id" UUID,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "locale" VARCHAR(16) NOT NULL DEFAULT 'en',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "gallery_albums_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "gallery_albums_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "gallery_albums_slug_unique" UNIQUE ("school_id", "slug"),
  CONSTRAINT "gallery_albums_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "gallery_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "album_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "caption" VARCHAR(240),
  "alt_text" VARCHAR(240) NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_featured" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "gallery_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "gallery_items_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "gallery_items_album_fkey" FOREIGN KEY ("album_id", "school_id") REFERENCES "gallery_albums"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "public_videos" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" VARCHAR(1000),
  "category" VARCHAR(40) NOT NULL,
  "source_type" VARCHAR(32) NOT NULL,
  "external_url" VARCHAR(400),
  "video_asset_id" UUID,
  "thumbnail_asset_id" UUID,
  "duration_seconds" INTEGER,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_visible" BOOLEAN NOT NULL DEFAULT true,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_videos_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_videos_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "admission_configurations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "is_open" BOOLEAN NOT NULL DEFAULT false,
  "academic_session" VARCHAR(60) NOT NULL,
  "available_classes" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "eligibility_summary" TEXT,
  "age_requirements" TEXT,
  "process_steps" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "required_documents" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "opens_on" DATE,
  "closes_on" DATE,
  "contact_email" VARCHAR(200),
  "contact_phone" VARCHAR(40),
  "instructions" TEXT,
  "faqs" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_configurations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_configurations_unique" UNIQUE ("school_id", "academic_session"),
  CONSTRAINT "admission_configurations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "admission_form_definitions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "version" INTEGER NOT NULL DEFAULT 1,
  "form_name" VARCHAR(160) NOT NULL,
  "academic_session" VARCHAR(60) NOT NULL,
  "available_classes" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "instructions" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "success_message" VARCHAR(600) NOT NULL,
  "fields" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "allowed_document_types" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_form_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_form_definitions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "admission_form_definitions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "admission_applications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "preferred_branch_id" UUID,
  "reference_number" VARCHAR(64) NOT NULL,
  "tracking_token_hash" CHAR(64) NOT NULL,
  "tracking_expires_at" TIMESTAMPTZ(3) NOT NULL,
  "idempotency_hash" CHAR(64) NOT NULL,
  "form_definition_id" UUID,
  "form_version" INTEGER NOT NULL DEFAULT 1,
  "academic_session" VARCHAR(60) NOT NULL,
  "applying_class" VARCHAR(120) NOT NULL,
  "student_name" VARCHAR(160) NOT NULL,
  "date_of_birth" DATE,
  "guardian_name" VARCHAR(160) NOT NULL,
  "relationship" VARCHAR(80) NOT NULL,
  "guardian_phone" VARCHAR(30) NOT NULL,
  "guardian_email" VARCHAR(200),
  "contact_preference" VARCHAR(16) NOT NULL DEFAULT 'EITHER',
  "address_summary" VARCHAR(600) NOT NULL,
  "previous_education" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "custom_responses" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "status" "AdmissionApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
  "reviewer_user_id" UUID,
  "enrollment_converted" BOOLEAN NOT NULL DEFAULT false,
  "retention_until" TIMESTAMPTZ(3),
  "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_applications_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "admission_applications_ref_unique" UNIQUE ("school_id", "reference_number"),
  CONSTRAINT "admission_applications_idem_unique" UNIQUE ("school_id", "idempotency_hash"),
  CONSTRAINT "admission_applications_no_auto_enroll" CHECK ("enrollment_converted" = false),
  CONSTRAINT "admission_applications_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "admission_applications_idx" ON "admission_applications"("school_id", "status", "applying_class", "submitted_at");

CREATE TABLE "admission_application_documents" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "application_id" UUID NOT NULL,
  "file_asset_id" UUID NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_application_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_application_documents_unique" UNIQUE ("school_id", "application_id", "file_asset_id"),
  CONSTRAINT "admission_application_documents_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "admission_application_documents_app_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "admission_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "admission_application_history" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "application_id" UUID NOT NULL,
  "from_status" "AdmissionApplicationStatus",
  "to_status" "AdmissionApplicationStatus" NOT NULL,
  "actor_user_id" UUID,
  "internal_note" VARCHAR(2000),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_application_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_application_history_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "admission_application_history_app_fkey" FOREIGN KEY ("application_id", "school_id") REFERENCES "admission_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "admission_enquiries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "preferred_branch_id" UUID,
  "reference_code" VARCHAR(48) NOT NULL,
  "guardian_name" VARCHAR(140) NOT NULL,
  "email" VARCHAR(200),
  "phone" VARCHAR(30),
  "interested_class" VARCHAR(120) NOT NULL,
  "message" VARCHAR(1200),
  "status" "AdmissionEnquiryStatus" NOT NULL DEFAULT 'NEW',
  "assigned_user_id" UUID,
  "follow_up_notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_enquiries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_enquiries_ref_unique" UNIQUE ("school_id", "reference_code"),
  CONSTRAINT "admission_enquiries_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "contact_enquiries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "reference_code" VARCHAR(48) NOT NULL,
  "sender_name" VARCHAR(140) NOT NULL,
  "email" VARCHAR(200),
  "phone" VARCHAR(30),
  "category" VARCHAR(32) NOT NULL,
  "subject" VARCHAR(200) NOT NULL,
  "message" TEXT NOT NULL,
  "status" "ContactEnquiryStatus" NOT NULL DEFAULT 'NEW',
  "assigned_user_id" UUID,
  "internal_notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_enquiries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contact_enquiries_ref_unique" UNIQUE ("school_id", "reference_code"),
  CONSTRAINT "contact_enquiries_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_fee_information" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session" VARCHAR(60) NOT NULL,
  "class_name" VARCHAR(80) NOT NULL,
  "fee_category" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500),
  "amount_minor" VARCHAR(19) NOT NULL,
  "currency_code" CHAR(3) NOT NULL DEFAULT 'INR',
  "billing_frequency" VARCHAR(24) NOT NULL,
  "payment_instructions" VARCHAR(800),
  "prospectus_asset_id" UUID,
  "effective_date" DATE,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_fee_information_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_fee_information_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "job_openings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "title" VARCHAR(200) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "department" VARCHAR(120) NOT NULL,
  "employment_type" VARCHAR(32) NOT NULL,
  "location" VARCHAR(200),
  "required_qualifications" TEXT NOT NULL,
  "experience_requirement" VARCHAR(500),
  "description" TEXT NOT NULL,
  "application_deadline" DATE,
  "is_open" BOOLEAN NOT NULL DEFAULT true,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "job_openings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "job_openings_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "job_openings_slug_unique" UNIQUE ("school_id", "slug"),
  CONSTRAINT "job_openings_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "career_applications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "job_opening_id" UUID NOT NULL,
  "reference_code" VARCHAR(48) NOT NULL,
  "applicant_name" VARCHAR(160) NOT NULL,
  "email" VARCHAR(200) NOT NULL,
  "phone" VARCHAR(30) NOT NULL,
  "qualifications" TEXT NOT NULL,
  "experience_summary" TEXT NOT NULL,
  "cover_letter" TEXT,
  "resume_asset_id" UUID,
  "status" "CareerApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "career_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "career_applications_ref_unique" UNIQUE ("school_id", "reference_code"),
  CONSTRAINT "career_applications_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "career_applications_job_fkey" FOREIGN KEY ("job_opening_id", "school_id") REFERENCES "job_openings"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "alumni_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "graduation_year" SMALLINT NOT NULL,
  "achievement_headline" VARCHAR(240),
  "story" TEXT NOT NULL,
  "photo_asset_id" UUID,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_visible" BOOLEAN NOT NULL DEFAULT true,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "alumni_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "alumni_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "alumni_registrations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "reference_code" VARCHAR(48) NOT NULL,
  "full_name" VARCHAR(160) NOT NULL,
  "graduation_year" SMALLINT NOT NULL,
  "email" VARCHAR(200) NOT NULL,
  "phone" VARCHAR(30),
  "profession_or_achievement" VARCHAR(300),
  "story_note" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "alumni_registrations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "alumni_registrations_ref_unique" UNIQUE ("school_id", "reference_code"),
  CONSTRAINT "alumni_registrations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_downloads" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" VARCHAR(600),
  "category" VARCHAR(40) NOT NULL,
  "file_asset_id" UUID NOT NULL,
  "language_code" VARCHAR(16) NOT NULL DEFAULT 'en',
  "effective_date" DATE,
  "expires_at" DATE,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_downloads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_downloads_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "disclosure_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "key" VARCHAR(80) NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "disclosure_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "disclosure_categories_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "disclosure_categories_key_unique" UNIQUE ("school_id", "key"),
  CONSTRAINT "disclosure_categories_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "disclosure_documents" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "category_id" UUID NOT NULL,
  "title" VARCHAR(220) NOT NULL,
  "description" VARCHAR(800),
  "document_asset_id" UUID NOT NULL,
  "effective_date" DATE,
  "review_reminder_date" DATE,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
  "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "disclosure_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "disclosure_documents_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "disclosure_documents_cat_fkey" FOREIGN KEY ("category_id", "school_id") REFERENCES "disclosure_categories"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "public_form_definitions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "form_key" VARCHAR(80) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "title" VARCHAR(160) NOT NULL,
  "fields" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "retention_days" INTEGER NOT NULL DEFAULT 365,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_form_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_form_definitions_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "public_form_definitions_unique" UNIQUE ("school_id", "form_key", "version"),
  CONSTRAINT "public_form_definitions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "public_form_submissions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "form_definition_id" UUID,
  "form_key" VARCHAR(80) NOT NULL,
  "form_version" INTEGER NOT NULL DEFAULT 1,
  "reference_code" VARCHAR(64) NOT NULL,
  "idempotency_hash" CHAR(64) NOT NULL,
  "payload" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "public_form_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "public_form_submissions_idem_unique" UNIQUE ("school_id", "idempotency_hash"),
  CONSTRAINT "public_form_submissions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "public_form_submissions_def_fkey" FOREIGN KEY ("form_definition_id", "school_id") REFERENCES "public_form_definitions"("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "publication_consent_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "file_asset_id" UUID NOT NULL,
  "approval_status" "WebsiteMediaConsentStatus" NOT NULL DEFAULT 'PENDING',
  "publication_purpose" VARCHAR(240) NOT NULL,
  "reviewer_user_id" UUID,
  "consent_reference" VARCHAR(120),
  "approved_at" TIMESTAMPTZ(3),
  "withdrawn_at" TIMESTAMPTZ(3),
  "withdrawal_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "publication_consent_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "publication_consent_records_unique" UNIQUE ("school_id", "file_asset_id"),
  CONSTRAINT "publication_consent_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Enable Strict PostgreSQL Row-Level Security on ALL Phase 14 tables
DO $$
DECLARE
  cms_table TEXT;
  public_cms_table TEXT;
BEGIN
  FOREACH cms_table IN ARRAY ARRAY[
    'cms_content_entries',
    'cms_content_revisions',
    'cms_content_categories',
    'cms_content_tags',
    'cms_approval_requests',
    'cms_approval_history',
    'public_school_profiles',
    'public_staff_profiles',
    'academic_programs',
    'public_facilities',
    'public_achievements',
    'public_testimonials',
    'school_notices',
    'school_events',
    'school_calendar_entries',
    'gallery_albums',
    'gallery_items',
    'public_videos',
    'admission_configurations',
    'admission_form_definitions',
    'admission_applications',
    'admission_application_documents',
    'admission_application_history',
    'admission_enquiries',
    'contact_enquiries',
    'public_fee_information',
    'job_openings',
    'career_applications',
    'alumni_profiles',
    'alumni_registrations',
    'public_downloads',
    'disclosure_categories',
    'disclosure_documents',
    'public_form_definitions',
    'public_form_submissions',
    'publication_consent_records'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', cms_table);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', cms_table);

    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      cms_table || '_tenant_isolation',
      cms_table
    );

    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true)',
      cms_table || '_platform_admin_access',
      cms_table
    );

    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true)',
      cms_table || '_migrator_access',
      cms_table
    );
  END LOOP;

  -- Restrict public website resolution explicitly to APPROVED, non-archived public collections ONLY
  FOREACH public_cms_table IN ARRAY ARRAY[
    'public_school_profiles',
    'public_staff_profiles',
    'academic_programs',
    'public_facilities',
    'public_achievements',
    'public_testimonials',
    'school_notices',
    'school_events',
    'school_calendar_entries',
    'gallery_albums',
    'public_videos',
    'public_fee_information',
    'job_openings',
    'alumni_profiles',
    'public_downloads',
    'disclosure_documents'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO arclivo_app USING (current_setting(''app.public_website_resolution'', true) = ''enabled'' AND "school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid AND "status" = ''APPROVED'' AND "archived_at" IS NULL)',
      public_cms_table || '_public_approved_read',
      public_cms_table
    );
  END LOOP;
END $$;

INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
) VALUES
  (gen_random_uuid(), 'school.cms.view', 'School CMS View', 'Allows viewing school CMS dashboard and entries.', 'school.cms', 'view', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.pages.manage', 'School CMS Manage Pages', 'Allows managing structured CMS pages.', 'school.cms.pages', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.content.create', 'School CMS Create Content', 'Allows creating draft CMS content entries.', 'school.cms.content', 'create', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.content.update', 'School CMS Update Content', 'Allows updating draft CMS content entries.', 'school.cms.content', 'update', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.content.review', 'School CMS Review Content', 'Allows reviewing submitted CMS content.', 'school.cms.content', 'review', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.content.approve', 'School CMS Approve Content', 'Allows approving CMS content for public release snapshots.', 'school.cms.content', 'approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.content.archive', 'School CMS Archive Content', 'Allows archiving obsolete CMS entries.', 'school.cms.content', 'archive', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.notices.manage', 'School CMS Notices', 'Allows managing public notices.', 'school.cms.notices', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.events.manage', 'School CMS Events & Calendar', 'Allows managing public events and calendars.', 'school.cms.events', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.gallery.manage', 'School CMS Gallery', 'Allows managing gallery albums and videos.', 'school.cms.gallery', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.profiles.manage', 'School CMS Public Profiles', 'Allows managing public leadership and faculty profiles.', 'school.cms.profiles', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.downloads.manage', 'School CMS Downloads', 'Allows managing public downloads.', 'school.cms.downloads', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.cms.disclosures.manage', 'School CMS Mandatory Disclosures', 'Allows managing regulatory disclosures.', 'school.cms.disclosures', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_enquiries.view', 'Admission Enquiries View', 'Allows viewing admission enquiries.', 'school.admission_enquiries', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_enquiries.manage', 'Admission Enquiries Manage', 'Allows managing admission enquiries.', 'school.admission_enquiries', 'manage', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_applications.view', 'Admission Applications View', 'Allows viewing intake applications.', 'school.admission_applications', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_applications.review', 'Admission Applications Review', 'Allows reviewing intake applications.', 'school.admission_applications', 'review', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_applications.manage', 'Admission Applications Manage', 'Allows managing intake forms and application settings.', 'school.admission_applications', 'manage', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_applications.view_documents', 'Admission Application Documents', 'Allows accessing private submitted applicant files.', 'school.admission_applications', 'view_documents', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.admission_applications.export', 'Admission Applications Export', 'Allows exporting intake records safely.', 'school.admission_applications', 'export', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.career_applications.view', 'Career Applications View', 'Allows viewing career applicants.', 'school.career_applications', 'view', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.career_applications.manage', 'Career Applications Manage', 'Allows managing job openings and applicant statuses.', 'school.career_applications', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.career_applications.view_documents', 'Career Application Resumes', 'Allows accessing private uploaded resumes.', 'school.career_applications', 'view_documents', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.contact_enquiries.view', 'Contact Enquiries View', 'Allows viewing contact enquiries.', 'school.contact_enquiries', 'view', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.contact_enquiries.manage', 'Contact Enquiries Manage', 'Allows managing and resolving contact enquiries.', 'school.contact_enquiries', 'manage', ARRAY['SCHOOL'::"AuthorizationScope", 'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.media.manage', 'School Website Media Consents Manage', 'Allows approving and withdrawing public media publication consent.', 'school.website.media', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.website.publish', 'School Website Publish', 'Allows publishing approved website releases.', 'school.website', 'publish', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.cms.view', 'school.cms.pages.manage', 'school.cms.content.create', 'school.cms.content.update',
    'school.cms.content.review', 'school.cms.content.approve', 'school.cms.content.archive',
    'school.cms.notices.manage', 'school.cms.events.manage', 'school.cms.gallery.manage',
    'school.cms.profiles.manage', 'school.cms.downloads.manage', 'school.cms.disclosures.manage',
    'school.admission_enquiries.view', 'school.admission_enquiries.manage',
    'school.admission_applications.view', 'school.admission_applications.review',
    'school.admission_applications.manage', 'school.admission_applications.view_documents',
    'school.admission_applications.export', 'school.career_applications.view',
    'school.career_applications.manage', 'school.career_applications.view_documents',
    'school.contact_enquiries.view', 'school.contact_enquiries.manage',
    'school.website.media.manage', 'school.website.publish'
  )
WHERE role."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN') AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'school.cms.view', 'school.cms.pages.manage', 'school.cms.content.create', 'school.cms.content.update',
    'school.cms.content.archive', 'school.cms.notices.manage', 'school.cms.events.manage',
    'school.cms.gallery.manage', 'school.cms.profiles.manage', 'school.cms.downloads.manage',
    'school.cms.disclosures.manage', 'school.website.media.manage'
  )
WHERE role."key" = 'WEBSITE_MANAGER' AND role."context" = 'SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "context" = 'PLATFORM' AND "scope_key" = 'PLATFORM';
