-- Phase 17: Enterprise Student Management, Admissions Conversion, Guardians, Enrollments,
-- Private Documents, ID Cards, Certificates, Transfers, Promotions & Bulk Import/Export

-- 1. Safely allow authorized Phase 17 application-to-student conversion while keeping public submissions unconverted
ALTER TABLE "admission_applications"
  DROP CONSTRAINT IF EXISTS "admission_applications_no_auto_enroll";

-- 2. Enumerations
CREATE TYPE "StudentLifecycleStatus" AS ENUM (
  'PENDING_ADMISSION',
  'ACTIVE',
  'INACTIVE',
  'ON_LEAVE',
  'WITHDRAWN',
  'TRANSFERRED',
  'GRADUATED',
  'ARCHIVED'
);

CREATE TYPE "StudentEnrollmentStatus" AS ENUM (
  'ACTIVE',
  'PENDING_PLACEMENT',
  'PROMOTED',
  'RETAINED',
  'TRANSFERRED',
  'WITHDRAWN',
  'GRADUATED',
  'COMPLETED',
  'CANCELLED'
);

CREATE TYPE "StudentGuardianRelationshipType" AS ENUM (
  'PARENT',
  'FATHER',
  'MOTHER',
  'LEGAL_GUARDIAN',
  'OTHER'
);

CREATE TYPE "GuardianRelationshipStatus" AS ENUM (
  'ACTIVE',
  'RESTRICTED',
  'REVOKED'
);

CREATE TYPE "StudentDocumentCategory" AS ENUM (
  'PROFILE_PHOTO',
  'BIRTH_CERTIFICATE',
  'REPORT_CARD',
  'TRANSFER_CERTIFICATE',
  'IDENTITY',
  'PREVIOUS_EDUCATION',
  'CERTIFICATE',
  'OTHER'
);

CREATE TYPE "StudentDocumentVerificationStatus" AS ENUM (
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'EXPIRED',
  'NOT_REQUIRED'
);

CREATE TYPE "StudentCertificateType" AS ENUM (
  'BONAFIDE',
  'TRANSFER',
  'SCHOOL_LEAVING',
  'ENROLLMENT_CONFIRMATION',
  'CHARACTER',
  'STUDY'
);

CREATE TYPE "StudentCertificateStatus" AS ENUM (
  'DRAFT',
  'APPROVED',
  'ISSUED',
  'CANCELLED',
  'SUPERSEDED'
);

CREATE TYPE "StudentImportBatchStatus" AS ENUM (
  'UPLOADED',
  'VALIDATED',
  'PROCESSING',
  'COMPLETED',
  'COMPLETED_WITH_ERRORS',
  'FAILED',
  'CANCELLED'
);

CREATE TYPE "StudentCustomFieldType" AS ENUM (
  'TEXT',
  'NUMBER',
  'DATE',
  'SELECT',
  'MULTI_SELECT',
  'BOOLEAN'
);

-- 3. Admission Number Configuration
CREATE TABLE "admission_number_configs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "prefix" VARCHAR(24) NOT NULL DEFAULT 'ADM-',
  "include_year" BOOLEAN NOT NULL DEFAULT true,
  "padding" INTEGER NOT NULL DEFAULT 4,
  "starting_number" INTEGER NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admission_number_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_number_configs_school_key" UNIQUE ("school_id"),
  CONSTRAINT "admission_number_configs_padding_check" CHECK ("padding" BETWEEN 3 AND 10),
  CONSTRAINT "admission_number_configs_start_check" CHECK ("starting_number" >= 1),
  CONSTRAINT "admission_number_configs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 4. Permanent Student Master Identity & Personal Profile
CREATE TABLE "students" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "admission_number" VARCHAR(64) NOT NULL,
  "first_name" VARCHAR(100) NOT NULL,
  "middle_name" VARCHAR(100),
  "last_name" VARCHAR(100) NOT NULL,
  "preferred_display_name" VARCHAR(220) NOT NULL,
  "normalized_name" VARCHAR(240) NOT NULL,
  "date_of_birth" DATE,
  "gender" VARCHAR(32),
  "photo_asset_id" UUID,
  "admission_date" DATE NOT NULL,
  "status" "StudentLifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
  "current_branch_id" UUID,
  "legacy_identifier" VARCHAR(80),
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),
  CONSTRAINT "students_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "students_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "students_school_admno_key" UNIQUE ("school_id", "admission_number"),
  CONSTRAINT "students_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "students_branch_fkey" FOREIGN KEY ("current_branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "students_photo_fkey" FOREIGN KEY ("photo_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "students_directory_idx" ON "students"("school_id", "status", "current_branch_id", "admission_date");
CREATE INDEX "students_name_search_idx" ON "students"("school_id", "normalized_name", "date_of_birth");

CREATE TABLE "student_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "blood_group" VARCHAR(16),
  "nationality" VARCHAR(80),
  "mother_tongue" VARCHAR(80),
  "medical_alert_summary" VARCHAR(500),
  "allergies_summary" VARCHAR(500),
  "dietary_notes" VARCHAR(300),
  "transport_requested" BOOLEAN NOT NULL DEFAULT false,
  "hostel_requested" BOOLEAN NOT NULL DEFAULT false,
  "notes" TEXT,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_profiles_student_key" UNIQUE ("school_id", "student_id"),
  CONSTRAINT "student_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_profiles_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "student_addresses" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "address_type" VARCHAR(32) NOT NULL DEFAULT 'RESIDENTIAL',
  "line_1" VARCHAR(240) NOT NULL,
  "line_2" VARCHAR(200),
  "city" VARCHAR(120) NOT NULL,
  "state_province" VARCHAR(120) NOT NULL,
  "postal_code" VARCHAR(24) NOT NULL,
  "country_code" CHAR(2) NOT NULL DEFAULT 'IN',
  "is_primary" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_addresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_addresses_type_check" CHECK ("address_type" IN ('RESIDENTIAL', 'CORRESPONDENCE')),
  CONSTRAINT "student_addresses_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_addresses_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "student_addresses_student_idx" ON "student_addresses"("school_id", "student_id");

CREATE TABLE "student_previous_education" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "previous_school_name" VARCHAR(200) NOT NULL,
  "previous_class" VARCHAR(100),
  "previous_session" VARCHAR(60),
  "board" VARCHAR(120),
  "transfer_certificate_no" VARCHAR(80),
  "leaving_date" DATE,
  "notes" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_previous_education_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_prev_edu_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_prev_edu_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 5. Guardians, Relationships & Siblings
CREATE TABLE "student_guardians" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "full_name" VARCHAR(180) NOT NULL,
  "normalized_name" VARCHAR(180) NOT NULL,
  "phone" VARCHAR(32) NOT NULL,
  "normalized_phone" VARCHAR(32) NOT NULL,
  "email" VARCHAR(200),
  "normalized_email" VARCHAR(200),
  "preferred_contact_method" VARCHAR(24) NOT NULL DEFAULT 'PHONE',
  "occupation" VARCHAR(120),
  "address_summary" VARCHAR(500),
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_guardians_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "student_guardians_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_guardians_lookup_idx" ON "student_guardians"("school_id", "normalized_phone", "normalized_email");

CREATE TABLE "guardian_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "guardian_id" UUID NOT NULL,
  "organization" VARCHAR(160),
  "work_phone" VARCHAR(32),
  "alternate_phone" VARCHAR(32),
  "notes" VARCHAR(500),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "guardian_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "guardian_profiles_guardian_key" UNIQUE ("school_id", "guardian_id"),
  CONSTRAINT "guardian_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "guardian_profiles_guardian_fkey" FOREIGN KEY ("guardian_id", "school_id") REFERENCES "student_guardians"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "student_guardian_relationships" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "guardian_id" UUID NOT NULL,
  "relationship_type" "StudentGuardianRelationshipType" NOT NULL DEFAULT 'PARENT',
  "is_primary_contact" BOOLEAN NOT NULL DEFAULT false,
  "is_emergency_contact" BOOLEAN NOT NULL DEFAULT true,
  "is_authorized_pickup" BOOLEAN NOT NULL DEFAULT true,
  "can_access_academics" BOOLEAN NOT NULL DEFAULT true,
  "can_access_attendance" BOOLEAN NOT NULL DEFAULT true,
  "can_access_fees" BOOLEAN NOT NULL DEFAULT true,
  "can_receive_notifications" BOOLEAN NOT NULL DEFAULT true,
  "status" "GuardianRelationshipStatus" NOT NULL DEFAULT 'ACTIVE',
  "verified_at" TIMESTAMPTZ(3),
  "verified_by_user_id" UUID,
  "revoked_at" TIMESTAMPTZ(3),
  "revocation_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_guardian_rel_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_guardian_rel_unique" UNIQUE ("school_id", "student_id", "guardian_id"),
  CONSTRAINT "student_guardian_rel_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_guardian_rel_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_guardian_rel_guardian_fkey" FOREIGN KEY ("guardian_id", "school_id") REFERENCES "student_guardians"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_guardian_rel_guardian_idx" ON "student_guardian_relationships"("school_id", "guardian_id", "status");

CREATE TABLE "student_sibling_links" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_a_id" UUID NOT NULL,
  "student_b_id" UUID NOT NULL,
  "shared_guardian_id" UUID,
  "verified_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_sibling_links_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_sibling_order_check" CHECK ("student_a_id" <> "student_b_id"),
  CONSTRAINT "student_sibling_pair_unique" UNIQUE ("school_id", "student_a_id", "student_b_id"),
  CONSTRAINT "student_sibling_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_sibling_a_fkey" FOREIGN KEY ("student_a_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_sibling_b_fkey" FOREIGN KEY ("student_b_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_sibling_guardian_fkey" FOREIGN KEY ("shared_guardian_id", "school_id") REFERENCES "student_guardians"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_emergency_contacts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "contact_name" VARCHAR(160) NOT NULL,
  "relationship" VARCHAR(80) NOT NULL,
  "phone" VARCHAR(32) NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 1,
  "is_authorized_pickup" BOOLEAN NOT NULL DEFAULT false,
  "notes" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_emergency_contacts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_emergency_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_emergency_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 6. Admissions, Enrollments & Lifecycle History
CREATE TABLE "student_admissions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "source_application_id" UUID,
  "admission_type" VARCHAR(32) NOT NULL,
  "admission_date" DATE NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "intended_class" VARCHAR(100) NOT NULL,
  "intended_section" VARCHAR(60),
  "admission_category" VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
  "admission_source" VARCHAR(60) NOT NULL DEFAULT 'DIRECT',
  "status" VARCHAR(32) NOT NULL DEFAULT 'CONFIRMED',
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_by_user_id" UUID,
  "handoff_metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_admissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_admissions_type_check" CHECK ("admission_type" IN ('ONLINE_CONVERSION', 'WALK_IN', 'BULK_IMPORT')),
  CONSTRAINT "student_admissions_source_app_unique" UNIQUE ("school_id", "source_application_id"),
  CONSTRAINT "student_admissions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_admissions_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_admissions_app_fkey" FOREIGN KEY ("source_application_id", "school_id") REFERENCES "admission_applications"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_admissions_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_admissions_session_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_admissions_lookup_idx" ON "student_admissions"("school_id", "branch_id", "academic_session_id", "admission_date");

CREATE TABLE "student_enrollments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "class_name" VARCHAR(100) NOT NULL,
  "section_name" VARCHAR(60),
  "roll_number" VARCHAR(32),
  "enrollment_date" DATE NOT NULL,
  "status" "StudentEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "completion_date" DATE,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_enrollments_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "student_enrollments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_enrollments_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_enrollments_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_enrollments_session_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "student_enrollments_one_active_per_session"
  ON "student_enrollments"("school_id", "student_id", "academic_session_id")
  WHERE "status" IN ('ACTIVE', 'PENDING_PLACEMENT');
CREATE UNIQUE INDEX "student_enrollments_unique_roll"
  ON "student_enrollments"("school_id", "branch_id", "academic_session_id", "class_name", COALESCE("section_name", ''), "roll_number")
  WHERE "status" = 'ACTIVE' AND "roll_number" IS NOT NULL;
CREATE INDEX "student_enrollments_filter_idx" ON "student_enrollments"("school_id", "academic_session_id", "branch_id", "class_name", "status");

CREATE TABLE "student_status_history" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "from_status" "StudentLifecycleStatus",
  "to_status" "StudentLifecycleStatus" NOT NULL,
  "effective_date" DATE NOT NULL,
  "reason" VARCHAR(400) NOT NULL,
  "actor_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_status_hist_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_status_hist_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_status_history_idx" ON "student_status_history"("school_id", "student_id", "created_at");

CREATE TABLE "student_enrollment_history" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "enrollment_id" UUID NOT NULL,
  "action" VARCHAR(48) NOT NULL,
  "from_class" VARCHAR(100),
  "to_class" VARCHAR(100),
  "from_section" VARCHAR(60),
  "to_section" VARCHAR(60),
  "actor_user_id" UUID,
  "note" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_enrollment_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_enr_hist_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_enr_hist_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_enr_hist_enr_fkey" FOREIGN KEY ("enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 7. Account Links, Documents, ID Cards, Certificates, Transfers & Promotions
CREATE TABLE "student_account_links" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'INVITED',
  "linked_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_account_links_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_account_links_student_key" UNIQUE ("school_id", "student_id"),
  CONSTRAINT "student_account_links_mem_key" UNIQUE ("school_id", "membership_id"),
  CONSTRAINT "student_account_links_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_account_links_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_account_links_user_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_account_links_mem_fkey" FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "guardian_account_links" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "guardian_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'INVITED',
  "linked_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "guardian_account_links_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "guardian_account_links_guard_key" UNIQUE ("school_id", "guardian_id"),
  CONSTRAINT "guardian_account_links_mem_key" UNIQUE ("school_id", "membership_id"),
  CONSTRAINT "guardian_account_links_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "guardian_account_links_guard_fkey" FOREIGN KEY ("guardian_id", "school_id") REFERENCES "student_guardians"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "guardian_account_links_user_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "guardian_account_links_mem_fkey" FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_documents" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "category" "StudentDocumentCategory" NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "file_asset_id" UUID NOT NULL,
  "verification_status" "StudentDocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "verified_by_user_id" UUID,
  "verified_at" TIMESTAMPTZ(3),
  "verification_notes" VARCHAR(500),
  "rejection_reason" VARCHAR(500),
  "expires_at" DATE,
  "replaced_by_document_id" UUID,
  "is_archived" BOOLEAN NOT NULL DEFAULT false,
  "uploaded_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_documents_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_documents_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_documents_asset_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_documents_lookup_idx" ON "student_documents"("school_id", "student_id", "category", "verification_status");

CREATE TABLE "identity_card_templates" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "orientation" VARCHAR(16) NOT NULL DEFAULT 'PORTRAIT',
  "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "identity_card_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "identity_card_templates_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "identity_card_templates_orient_check" CHECK ("orientation" IN ('PORTRAIT', 'LANDSCAPE')),
  CONSTRAINT "identity_card_templates_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_identity_cards" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "template_id" UUID,
  "card_number" VARCHAR(64) NOT NULL,
  "qr_reference_code" VARCHAR(64) NOT NULL,
  "qr_token_hash" CHAR(64) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "pdf_file_asset_id" UUID,
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" DATE,
  "issued_by_user_id" UUID,
  "revoked_at" TIMESTAMPTZ(3),
  "revoked_by_user_id" UUID,
  "revocation_reason" VARCHAR(400),
  CONSTRAINT "student_identity_cards_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_id_cards_num_unique" UNIQUE ("school_id", "card_number"),
  CONSTRAINT "student_id_cards_qr_unique" UNIQUE ("school_id", "qr_reference_code"),
  CONSTRAINT "student_id_cards_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_id_cards_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_id_cards_tpl_fkey" FOREIGN KEY ("template_id", "school_id") REFERENCES "identity_card_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_id_cards_asset_fkey" FOREIGN KEY ("pdf_file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "certificate_templates" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "certificate_type" "StudentCertificateType" NOT NULL,
  "name" VARCHAR(140) NOT NULL,
  "header_title" VARCHAR(200) NOT NULL,
  "body_template" TEXT NOT NULL,
  "signatory_name" VARCHAR(160) NOT NULL,
  "signatory_title" VARCHAR(120) NOT NULL,
  "is_reviewed" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "certificate_templates_unique" UNIQUE ("school_id", "certificate_type", "name"),
  CONSTRAINT "certificate_templates_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_certificates" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "certificate_type" "StudentCertificateType" NOT NULL,
  "certificate_number" VARCHAR(64) NOT NULL,
  "status" "StudentCertificateStatus" NOT NULL DEFAULT 'DRAFT',
  "issued_snapshot" JSONB NOT NULL,
  "signatory_name" VARCHAR(160) NOT NULL,
  "signatory_title" VARCHAR(120) NOT NULL,
  "pdf_file_asset_id" UUID,
  "issued_date" DATE,
  "approved_by_user_id" UUID,
  "issued_by_user_id" UUID,
  "reissued_from_id" UUID,
  "cancellation_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_certificates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_certs_num_unique" UNIQUE ("school_id", "certificate_number"),
  CONSTRAINT "student_certs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_certs_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_certs_asset_fkey" FOREIGN KEY ("pdf_file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_certificates_lookup_idx" ON "student_certificates"("school_id", "student_id", "certificate_type", "status");

CREATE TABLE "student_transfers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "transfer_type" VARCHAR(32) NOT NULL,
  "from_branch_id" UUID,
  "to_branch_id" UUID,
  "destination_school_name" VARCHAR(200),
  "effective_date" DATE NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
  "actor_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_transfers_type_check" CHECK ("transfer_type" IN ('INTERNAL_BRANCH', 'EXTERNAL_TRANSFER', 'WITHDRAWAL', 'GRADUATION')),
  CONSTRAINT "student_transfers_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transfers_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transfers_from_b_fkey" FOREIGN KEY ("from_branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transfers_to_b_fkey" FOREIGN KEY ("to_branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_promotions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "from_session_id" UUID NOT NULL,
  "to_session_id" UUID NOT NULL,
  "from_class" VARCHAR(100) NOT NULL,
  "to_class" VARCHAR(100) NOT NULL,
  "to_section" VARCHAR(60),
  "decision" VARCHAR(24) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "actor_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_promotions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_promotions_decision_check" CHECK ("decision" IN ('PROMOTED', 'RETAINED', 'GRADUATED')),
  CONSTRAINT "student_promotions_idem_unique" UNIQUE ("school_id", "student_id", "to_session_id"),
  CONSTRAINT "student_promotions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_promotions_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_promotions_from_s_fkey" FOREIGN KEY ("from_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_promotions_to_s_fkey" FOREIGN KEY ("to_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 8. Bulk Import Batches & Custom Student Fields
CREATE TABLE "student_import_batches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID,
  "file_name" VARCHAR(255) NOT NULL,
  "file_type" VARCHAR(16) NOT NULL,
  "status" "StudentImportBatchStatus" NOT NULL DEFAULT 'UPLOADED',
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "valid_rows" INTEGER NOT NULL DEFAULT 0,
  "invalid_rows" INTEGER NOT NULL DEFAULT 0,
  "imported_rows" INTEGER NOT NULL DEFAULT 0,
  "failed_rows" INTEGER NOT NULL DEFAULT 0,
  "mapping_config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "idempotency_key" VARCHAR(128),
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "student_import_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_import_batches_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "student_import_batches_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_import_rows" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "batch_id" UUID NOT NULL,
  "row_number" INTEGER NOT NULL,
  "raw_payload" JSONB NOT NULL,
  "normalized_payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "validation_errors" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "duplicate_warning" VARCHAR(300),
  "row_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "created_student_id" UUID,
  "error_message" VARCHAR(400),
  CONSTRAINT "student_import_rows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_import_rows_unique" UNIQUE ("school_id", "batch_id", "row_number"),
  CONSTRAINT "student_import_rows_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_import_rows_batch_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "student_import_batches"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "student_custom_field_definitions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "field_key" VARCHAR(64) NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "field_type" "StudentCustomFieldType" NOT NULL,
  "is_required" BOOLEAN NOT NULL DEFAULT false,
  "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
  "options" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "visibility_scope" VARCHAR(32) NOT NULL DEFAULT 'SCHOOL_STAFF',
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_custom_field_defs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_custom_field_defs_key" UNIQUE ("school_id", "field_key"),
  CONSTRAINT "student_custom_field_defs_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "student_custom_field_defs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_custom_field_values" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "field_definition_id" UUID NOT NULL,
  "value_payload" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_custom_field_vals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_custom_field_vals_unique" UNIQUE ("school_id", "student_id", "field_definition_id"),
  CONSTRAINT "student_custom_field_vals_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_custom_field_vals_student_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_custom_field_vals_def_fkey" FOREIGN KEY ("field_definition_id", "school_id") REFERENCES "student_custom_field_definitions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 9. Strict Row-Level Security across all Phase 17 Tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'admission_number_configs',
    'students',
    'student_profiles',
    'student_addresses',
    'student_previous_education',
    'student_guardians',
    'guardian_profiles',
    'student_guardian_relationships',
    'student_sibling_links',
    'student_emergency_contacts',
    'student_admissions',
    'student_enrollments',
    'student_status_history',
    'student_enrollment_history',
    'student_account_links',
    'guardian_account_links',
    'student_documents',
    'identity_card_templates',
    'student_identity_cards',
    'certificate_templates',
    'student_certificates',
    'student_transfers',
    'student_promotions',
    'student_import_batches',
    'student_import_rows',
    'student_custom_field_definitions',
    'student_custom_field_values'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY "%s_tenant_isolation" ON %I USING (
        NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid = "school_id"
      ) WITH CHECK (
        NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid = "school_id"
      )',
      t, t
    );
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "admission_number_configs", "students", "student_profiles", "student_addresses", "student_previous_education",
  "student_guardians", "guardian_profiles", "student_guardian_relationships", "student_sibling_links",
  "student_emergency_contacts", "student_admissions", "student_enrollments", "student_status_history",
  "student_enrollment_history", "student_account_links", "guardian_account_links", "student_documents",
  "identity_card_templates", "student_identity_cards", "certificate_templates", "student_certificates",
  "student_transfers", "student_promotions", "student_import_batches", "student_import_rows",
  "student_custom_field_definitions", "student_custom_field_values"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "admission_number_configs", "students", "student_profiles", "student_addresses", "student_previous_education",
  "student_guardians", "guardian_profiles", "student_guardian_relationships", "student_sibling_links",
  "student_emergency_contacts", "student_admissions", "student_enrollments", "student_status_history",
  "student_enrollment_history", "student_account_links", "guardian_account_links", "student_documents",
  "identity_card_templates", "student_identity_cards", "certificate_templates", "student_certificates",
  "student_transfers", "student_promotions", "student_import_batches", "student_import_rows",
  "student_custom_field_definitions", "student_custom_field_values"
TO arclivo_backup;

-- 10. Activate Phase 17 Permissions & Seed Grants for Default School Roles
INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
)
VALUES
  (gen_random_uuid(), 'students.view_sensitive', 'Students View Sensitive', 'Allows viewing sensitive student fields.', 'students', 'view_sensitive', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.import', 'Students Import', 'Allows bulk CSV/Excel student import.', 'students', 'import', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.manage_documents', 'Students Manage Documents', 'Allows uploading and replacing private student documents.', 'students', 'manage_documents', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.verify_documents', 'Students Verify Documents', 'Allows verifying or rejecting uploaded student documents.', 'students', 'verify_documents', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.manage_accounts', 'Students Manage Accounts', 'Allows inviting and managing student and guardian login accounts.', 'students', 'manage_accounts', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.manage_enrollment', 'Students Manage Enrollment', 'Allows assigning classes, sections, and roll numbers.', 'students', 'manage_enrollment', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.promote', 'Students Promote', 'Allows promoting or retaining students across sessions.', 'students', 'promote', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.transfer', 'Students Transfer', 'Allows processing student internal or external transfers.', 'students', 'transfer', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.withdraw', 'Students Withdraw', 'Allows withdrawing or graduating students.', 'students', 'withdraw', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.generate_id_card', 'Students Generate ID Card', 'Allows generating and revoking student ID cards.', 'students', 'generate_id_card', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.issue_certificate', 'Students Issue Certificate', 'Allows drafting and issuing student certificates.', 'students', 'issue_certificate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.approve_certificate', 'Students Approve Certificate', 'Allows approving official certificate releases.', 'students', 'approve_certificate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'students.reports.view', 'Students Reports View', 'Allows viewing student strength and admission reports.', 'students.reports', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'admissions.approve', 'Admissions Approve', 'Allows approving admission decisions.', 'admissions', 'approve', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'admissions.convert', 'Admissions Convert', 'Allows converting approved online applications to students.', 'admissions', 'convert', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'admissions.manage', 'Admissions Manage', 'Allows configuring admission numbering and policies.', 'admissions', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'guardians.view', 'Guardians View', 'Allows viewing guardian profiles and linked contacts.', 'guardians', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'guardians.manage', 'Guardians Manage', 'Allows creating and updating guardian and sibling links.', 'guardians', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'guardians.manage_access', 'Guardians Manage Access', 'Allows granting or revoking guardian account and child permissions.', 'guardians', 'manage_access', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

UPDATE "permissions"
SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'students.view', 'students.create', 'students.update', 'students.archive', 'students.restore', 'students.export',
  'admissions.view', 'admissions.create', 'admissions.review', 'admissions.process', 'admissions.verify_documents', 'admissions.enroll', 'admissions.export'
);

-- Seed School Owner & School Admin full school grants
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN')
  AND p."key" IN (
    'students.view', 'students.create', 'students.update', 'students.archive', 'students.restore', 'students.export',
    'students.view_sensitive', 'students.import', 'students.manage_documents', 'students.verify_documents',
    'students.manage_accounts', 'students.manage_enrollment', 'students.promote', 'students.transfer', 'students.withdraw',
    'students.generate_id_card', 'students.issue_certificate', 'students.approve_certificate', 'students.reports.view',
    'admissions.view', 'admissions.create', 'admissions.review', 'admissions.process', 'admissions.verify_documents',
    'admissions.approve', 'admissions.convert', 'admissions.enroll', 'admissions.export', 'admissions.manage',
    'guardians.view', 'guardians.manage', 'guardians.manage_access'
  )
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- Seed Branch Admin & Admission Manager branch grants
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['BRANCH'::"AuthorizationScope"]
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."key" IN ('BRANCH_ADMIN', 'ADMISSION_MANAGER')
  AND p."key" IN (
    'students.view', 'students.create', 'students.update', 'students.export',
    'students.manage_documents', 'students.verify_documents', 'students.manage_enrollment',
    'students.generate_id_card', 'students.issue_certificate', 'students.reports.view',
    'admissions.view', 'admissions.create', 'admissions.review', 'admissions.process', 'admissions.verify_documents',
    'admissions.approve', 'admissions.convert', 'admissions.enroll', 'admissions.export',
    'guardians.view', 'guardians.manage'
  )
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
