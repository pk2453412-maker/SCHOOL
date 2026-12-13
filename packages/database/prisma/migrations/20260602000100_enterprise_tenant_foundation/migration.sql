DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_app')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_platform_admin')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_migrator')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_backup')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_auth') THEN
    RAISE EXCEPTION 'Create arclivo_app, arclivo_platform_admin, arclivo_migrator, arclivo_auth, and arclivo_backup roles using infrastructure/database/bootstrap-roles.sql before migrating';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname IN ('arclivo_app', 'arclivo_platform_admin', 'arclivo_migrator', 'arclivo_auth', 'arclivo_backup')
      AND (rolsuper OR rolcanlogin)
  ) THEN
    RAISE EXCEPTION 'Arclivo group roles must be non-login and non-superuser roles';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname IN ('arclivo_app', 'arclivo_platform_admin', 'arclivo_migrator', 'arclivo_auth')
      AND rolbypassrls
  ) THEN
    RAISE EXCEPTION 'Application, platform-admin, and migration roles must not bypass RLS';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'arclivo_backup' AND rolbypassrls AND NOT rolsuper
  ) THEN
    RAISE EXCEPTION 'The dedicated backup role must have BYPASSRLS without superuser privileges';
  END IF;
  IF NOT pg_has_role(session_user, 'arclivo_migrator', 'member') THEN
    RAISE EXCEPTION 'Run migrations using a dedicated login granted arclivo_migrator';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = session_user AND (rolsuper OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'The migration login must not be superuser or bypass RLS';
  END IF;
END
$$;

CREATE TYPE "SchoolStatus" AS ENUM ('DRAFT', 'PENDING', 'TRIAL', 'ACTIVE', 'SUSPENDED', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "SchoolType" AS ENUM ('PUBLIC', 'PRIVATE', 'CHARTER', 'INTERNATIONAL', 'OTHER');
CREATE TYPE "AcademicSessionStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'ARCHIVED');
CREATE TYPE "DomainType" AS ENUM ('PLATFORM_SUBDOMAIN', 'CUSTOM');
CREATE TYPE "DomainVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'FAILED');
CREATE TYPE "CertificateStatus" AS ENUM ('NOT_REQUESTED', 'PENDING', 'ISSUED', 'FAILED');
CREATE TYPE "WebsitePageKind" AS ENUM ('HOME', 'STANDARD', 'SYSTEM');
CREATE TYPE "WebsitePageStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "FileVisibility" AS ENUM ('PUBLIC', 'PRIVATE');
CREATE TYPE "FileCategory" AS ENUM ('BRANDING', 'BANNERS', 'WEBSITE', 'GALLERY', 'STUDENTS', 'TEACHERS', 'STAFF', 'DOCUMENTS', 'RECEIPTS', 'REPORT_CARDS', 'CERTIFICATES');
CREATE TYPE "FileLifecycleStatus" AS ENUM ('UPLOADING', 'ACTIVE', 'QUARANTINED', 'DELETED');
CREATE TYPE "ProvisioningStatus" AS ENUM ('PROCESSING', 'COMPLETED');
CREATE TYPE "StorageProvisioningStatus" AS ENUM ('PENDING', 'READY', 'FAILED');

CREATE TABLE "schools" (
  "id" UUID NOT NULL,
  "school_code" VARCHAR(32) NOT NULL,
  "slug" VARCHAR(80) NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "status" "SchoolStatus" NOT NULL DEFAULT 'DRAFT',
  "default_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
  "default_language" VARCHAR(16) NOT NULL DEFAULT 'en',
  "default_currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "schools_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "schools_school_code_key" UNIQUE ("school_code"),
  CONSTRAINT "schools_slug_key" UNIQUE ("slug")
);

CREATE TABLE "branches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "email" VARCHAR(254),
  "phone" VARCHAR(40),
  "address_line_1" VARCHAR(200),
  "address_line_2" VARCHAR(200),
  "city" VARCHAR(120),
  "state_province" VARCHAR(120),
  "postal_code" VARCHAR(24),
  "country_code" CHAR(2),
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "branches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "branches_school_id_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "branches_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "branches_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "branches_school_id_is_active_idx" ON "branches" ("school_id", "is_active");
CREATE UNIQUE INDEX "branches_one_active_primary_per_school" ON "branches" ("school_id") WHERE "is_primary" AND "is_active";

CREATE TABLE "academic_sessions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "is_current" BOOLEAN NOT NULL DEFAULT false,
  "status" "AcademicSessionStatus" NOT NULL DEFAULT 'PLANNED',
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "academic_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_sessions_school_id_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "academic_sessions_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "academic_sessions_date_range_check" CHECK ("end_date" > "start_date"),
  CONSTRAINT "academic_sessions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "academic_sessions_school_id_start_date_end_date_idx" ON "academic_sessions" ("school_id", "start_date", "end_date");
CREATE UNIQUE INDEX "academic_sessions_one_current_per_school" ON "academic_sessions" ("school_id") WHERE "is_current";

CREATE TABLE "domains" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "hostname" VARCHAR(253) NOT NULL,
  "type" "DomainType" NOT NULL,
  "verification_status" "DomainVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "verification_token_hash" VARCHAR(128),
  "verified_at" TIMESTAMPTZ(3),
  "certificate_status" "CertificateStatus" NOT NULL DEFAULT 'NOT_REQUESTED',
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "domains_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domains_hostname_key" UNIQUE ("hostname"),
  CONSTRAINT "domains_hostname_normalized_check" CHECK (
    "hostname" = lower("hostname") AND
    "hostname" ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$' AND
    "hostname" !~ '^[0-9.]+$'
  ),
  CONSTRAINT "domains_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "domains_school_id_verification_status_idx" ON "domains" ("school_id", "verification_status");
CREATE UNIQUE INDEX "domains_one_primary_per_school" ON "domains" ("school_id") WHERE "is_primary";

CREATE TABLE "file_assets" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "original_filename" VARCHAR(255) NOT NULL,
  "storage_key" VARCHAR(500) NOT NULL,
  "mime_type" VARCHAR(127) NOT NULL,
  "size_bytes" BIGINT NOT NULL,
  "checksum_sha256" CHAR(64),
  "visibility" "FileVisibility" NOT NULL DEFAULT 'PRIVATE',
  "category" "FileCategory" NOT NULL,
  "lifecycle_status" "FileLifecycleStatus" NOT NULL DEFAULT 'UPLOADING',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "file_assets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "file_assets_storage_key_key" UNIQUE ("storage_key"),
  CONSTRAINT "file_assets_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "file_assets_size_nonnegative_check" CHECK ("size_bytes" >= 0),
  CONSTRAINT "file_assets_visibility_category_check" CHECK (
    ("visibility" = 'PUBLIC' AND "category" IN ('BRANDING', 'BANNERS', 'WEBSITE', 'GALLERY')) OR
    ("visibility" = 'PRIVATE' AND "category" IN ('STUDENTS', 'TEACHERS', 'STAFF', 'DOCUMENTS', 'RECEIPTS', 'REPORT_CARDS', 'CERTIFICATES'))
  ),
  CONSTRAINT "file_assets_storage_key_relative_check" CHECK (
    "storage_key" !~ '(^/|(^|/)\.\.?(/|$)|\\|:)'
  ),
  CONSTRAINT "file_assets_checksum_sha256_check" CHECK (
    "checksum_sha256" IS NULL OR "checksum_sha256" ~ '^[0-9a-fA-F]{64}$'
  ),
  CONSTRAINT "file_assets_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "file_assets_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "file_assets_school_id_branch_id_category_idx" ON "file_assets" ("school_id", "branch_id", "category");
CREATE INDEX "file_assets_school_id_visibility_lifecycle_status_idx" ON "file_assets" ("school_id", "visibility", "lifecycle_status");

CREATE TABLE "school_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "legal_name" VARCHAR(240),
  "school_type" "SchoolType",
  "registration_number" VARCHAR(100),
  "education_board" VARCHAR(160),
  "affiliation_number" VARCHAR(100),
  "email" VARCHAR(254),
  "phone" VARCHAR(40),
  "address_line_1" VARCHAR(200),
  "address_line_2" VARCHAR(200),
  "city" VARCHAR(120),
  "state_province" VARCHAR(120),
  "postal_code" VARCHAR(24),
  "country_code" CHAR(2),
  "establishment_year" SMALLINT,
  "logo_asset_id" UUID,
  "favicon_asset_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_profiles_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "school_profiles_establishment_year_check" CHECK ("establishment_year" IS NULL OR "establishment_year" BETWEEN 1000 AND 9999),
  CONSTRAINT "school_profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_profiles_logo_asset_id_school_id_fkey" FOREIGN KEY ("logo_asset_id", "school_id") REFERENCES "file_assets" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_profiles_favicon_asset_id_school_id_fkey" FOREIGN KEY ("favicon_asset_id", "school_id") REFERENCES "file_assets" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "school_settings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "settings" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_settings_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "school_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "websites" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "websites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "websites_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "websites_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "websites_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "website_settings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "header_config" JSONB NOT NULL DEFAULT '{}',
  "footer_config" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_settings_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "website_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "websites" ("school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "website_themes" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "colors" JSONB NOT NULL DEFAULT '{}',
  "fonts" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_themes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_themes_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "website_themes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "websites" ("school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "website_pages" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "slug" VARCHAR(160) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "kind" "WebsitePageKind" NOT NULL DEFAULT 'STANDARD',
  "status" "WebsitePageStatus" NOT NULL DEFAULT 'DRAFT',
  "content" JSONB NOT NULL DEFAULT '{}',
  "seo_title" VARCHAR(200),
  "seo_description" VARCHAR(320),
  "seo_image_asset_id" UUID,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_pages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_pages_school_id_slug_key" UNIQUE ("school_id", "slug"),
  CONSTRAINT "website_pages_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "website_pages_school_id_website_id_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_pages_seo_image_asset_id_school_id_fkey" FOREIGN KEY ("seo_image_asset_id", "school_id") REFERENCES "file_assets" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_pages_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "website_pages_school_id_status_idx" ON "website_pages" ("school_id", "status");
CREATE UNIQUE INDEX "website_pages_one_home_per_school" ON "website_pages" ("school_id") WHERE "kind" = 'HOME';

CREATE TABLE "website_revisions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_page_id" UUID NOT NULL,
  "revision" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "created_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_revisions_school_id_website_page_id_revision_key" UNIQUE ("school_id", "website_page_id", "revision"),
  CONSTRAINT "website_revisions_revision_positive_check" CHECK ("revision" > 0),
  CONSTRAINT "website_revisions_website_page_id_school_id_fkey" FOREIGN KEY ("website_page_id", "school_id") REFERENCES "website_pages" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_revisions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "website_revisions_school_id_created_at_idx" ON "website_revisions" ("school_id", "created_at");

CREATE TABLE "website_navigation" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "website_id" UUID NOT NULL,
  "menu_key" VARCHAR(40) NOT NULL,
  "items" JSONB NOT NULL DEFAULT '[]',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "website_navigation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_navigation_school_id_menu_key_key" UNIQUE ("school_id", "menu_key"),
  CONSTRAINT "website_navigation_website_id_school_id_fkey" FOREIGN KEY ("website_id", "school_id") REFERENCES "websites" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "website_navigation_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "feature_definitions" (
  "id" UUID NOT NULL,
  "key" VARCHAR(80) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500),
  "default_enabled" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "feature_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "feature_definitions_key_key" UNIQUE ("key")
);

INSERT INTO "feature_definitions"
  ("id", "key", "name", "default_enabled", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'student-management', 'Student Management', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'teacher-management', 'Teacher Management', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance', 'Attendance', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'admissions', 'Admissions', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'fees', 'Fees', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'examinations', 'Examinations', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable', 'Timetable', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'homework', 'Homework', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'library', 'Library', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'transport', 'Transport', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hostel', 'Hostel', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'payroll', 'Payroll', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'inventory', 'Inventory', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'website-builder', 'Website Builder', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'custom-domains', 'Custom Domains', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'mobile-app', 'Mobile App', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'advanced-reports', 'Advanced Reports', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'automation', 'Automation', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'multi-branch-management', 'Multi-Branch Management', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

CREATE TABLE "school_feature_overrides" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "feature_id" UUID NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "reason" VARCHAR(500),
  "changed_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_feature_overrides_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_feature_overrides_school_id_feature_id_key" UNIQUE ("school_id", "feature_id"),
  CONSTRAINT "school_feature_overrides_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_feature_overrides_feature_id_fkey" FOREIGN KEY ("feature_id") REFERENCES "feature_definitions" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "school_feature_overrides_school_id_enabled_idx" ON "school_feature_overrides" ("school_id", "enabled");

CREATE TABLE "audit_logs" (
  "id" UUID NOT NULL,
  "school_id" UUID,
  "branch_id" UUID,
  "actor_id" UUID,
  "request_id" VARCHAR(128),
  "action" VARCHAR(100) NOT NULL,
  "entity_type" VARCHAR(100) NOT NULL,
  "entity_id" VARCHAR(128),
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_branch_requires_school_check" CHECK ("branch_id" IS NULL OR "school_id" IS NOT NULL),
  CONSTRAINT "audit_logs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "audit_logs_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "audit_logs_school_id_created_at_idx" ON "audit_logs" ("school_id", "created_at");
CREATE INDEX "audit_logs_school_id_entity_type_entity_id_idx" ON "audit_logs" ("school_id", "entity_type", "entity_id");

CREATE TABLE "number_series" (
  "id" UUID NOT NULL,
  "school_id" UUID,
  "branch_id" UUID,
  "academic_session_id" UUID,
  "series_key" VARCHAR(80) NOT NULL,
  "scope_key" VARCHAR(100) NOT NULL,
  "prefix" VARCHAR(32) NOT NULL,
  "current_value" BIGINT NOT NULL DEFAULT 0,
  "padding" SMALLINT NOT NULL DEFAULT 5,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "number_series_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "number_series_dimensions_require_school_check" CHECK (
    ("branch_id" IS NULL OR "school_id" IS NOT NULL) AND
    ("academic_session_id" IS NULL OR "school_id" IS NOT NULL)
  ),
  CONSTRAINT "number_series_value_check" CHECK ("current_value" >= 0),
  CONSTRAINT "number_series_padding_check" CHECK ("padding" BETWEEN 1 AND 12),
  CONSTRAINT "number_series_school_id_series_key_scope_key_key" UNIQUE ("school_id", "series_key", "scope_key"),
  CONSTRAINT "number_series_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "number_series_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "number_series_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "number_series_tenant_scope_key" ON "number_series" ("school_id", "series_key", "scope_key") WHERE "school_id" IS NOT NULL;
CREATE UNIQUE INDEX "number_series_platform_scope_key" ON "number_series" ("series_key", "scope_key") WHERE "school_id" IS NULL;

CREATE TABLE "provisioning_requests" (
  "id" UUID NOT NULL,
  "request_key" VARCHAR(128) NOT NULL,
  "school_id" UUID,
  "status" "ProvisioningStatus" NOT NULL DEFAULT 'PROCESSING',
  "input" JSONB NOT NULL,
  "completed_at" TIMESTAMPTZ(3),
  "storage_status" "StorageProvisioningStatus" NOT NULL DEFAULT 'PENDING',
  "storage_attempts" INTEGER NOT NULL DEFAULT 0,
  "storage_last_attempt_at" TIMESTAMPTZ(3),
  "storage_error_code" VARCHAR(80),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "provisioning_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provisioning_requests_request_key_key" UNIQUE ("request_key"),
  CONSTRAINT "provisioning_requests_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "provisioning_requests_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "provisioning_requests_storage_attempts_nonnegative_check" CHECK ("storage_attempts" >= 0)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "schools", "school_profiles", "branches", "academic_sessions", "domains",
  "school_settings", "websites", "website_settings", "website_themes",
  "website_pages", "website_revisions", "website_navigation",
  "feature_definitions", "school_feature_overrides", "file_assets",
  "number_series", "provisioning_requests"
TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "schools", "school_profiles", "branches", "academic_sessions", "domains",
  "school_settings", "websites", "website_settings", "website_themes",
  "website_pages", "website_revisions", "website_navigation",
  "school_feature_overrides", "file_assets", "number_series"
TO arclivo_app;
GRANT SELECT ON "feature_definitions" TO arclivo_app;
GRANT INSERT ON "audit_logs" TO arclivo_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "schools", "school_profiles", "branches", "academic_sessions", "domains",
  "school_settings", "websites", "website_settings", "website_themes",
  "website_pages", "website_revisions", "website_navigation",
  "feature_definitions", "school_feature_overrides", "file_assets",
  "number_series", "provisioning_requests"
TO arclivo_platform_admin;
GRANT SELECT, INSERT ON "audit_logs" TO arclivo_platform_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON "audit_logs" TO arclivo_migrator;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO arclivo_migrator;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO arclivo_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO arclivo_backup;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO arclivo_migrator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO arclivo_migrator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO arclivo_backup;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO arclivo_backup;

ALTER TABLE "schools" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "schools" FORCE ROW LEVEL SECURITY;
CREATE POLICY "schools_tenant_access" ON "schools" FOR ALL TO arclivo_app
  USING ("id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "schools_platform_admin_access" ON "schools" FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "schools_migrator_access" ON "schools" FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true);

DO $$
DECLARE
  tenant_table TEXT;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'school_profiles', 'branches', 'academic_sessions', 'domains', 'school_settings',
    'websites', 'website_settings', 'website_themes', 'website_pages',
    'website_revisions', 'website_navigation', 'school_feature_overrides',
    'file_assets', 'number_series'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      tenant_table || '_tenant_access', tenant_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true)',
      tenant_table || '_platform_admin_access', tenant_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true)',
      tenant_table || '_migrator_access', tenant_table
    );
  END LOOP;
END
$$;

ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "audit_logs_tenant_insert" ON "audit_logs" FOR INSERT TO arclivo_app
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "audit_logs_platform_admin_select" ON "audit_logs" FOR SELECT TO arclivo_platform_admin USING (true);
CREATE POLICY "audit_logs_platform_admin_insert" ON "audit_logs" FOR INSERT TO arclivo_platform_admin WITH CHECK (true);
CREATE POLICY "audit_logs_migrator_access" ON "audit_logs" FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true);

ALTER TABLE "provisioning_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "provisioning_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "provisioning_requests_platform_admin_access" ON "provisioning_requests"
  FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true);
CREATE POLICY "provisioning_requests_migrator_access" ON "provisioning_requests"
  FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true);

CREATE FUNCTION prevent_audit_log_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit log records are append-only';
END
$$;
CREATE TRIGGER "audit_logs_append_only"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
