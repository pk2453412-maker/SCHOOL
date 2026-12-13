-- Phase 18: Enterprise Teacher, Staff, Recruitment & Human Resource Management System (HRMS)

-- 1. Enumerations
CREATE TYPE "EmployeeLifecycleStatus" AS ENUM (
  'DRAFT',
  'ONBOARDING',
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'RESIGNED',
  'TERMINATED',
  'RETIRED',
  'CONTRACT_ENDED',
  'ARCHIVED'
);

CREATE TYPE "EmploymentType" AS ENUM (
  'PERMANENT',
  'PROBATION',
  'CONTRACTUAL',
  'PART_TIME',
  'TEMPORARY',
  'VISITING',
  'INTERN',
  'OTHER'
);

CREATE TYPE "EmployeeDocumentCategory" AS ENUM (
  'PROFILE_PHOTO',
  'QUALIFICATION',
  'EXPERIENCE',
  'EMPLOYMENT',
  'CONTRACT',
  'IDENTITY',
  'COMPENSATION',
  'CERTIFICATE',
  'OTHER'
);

CREATE TYPE "EmployeeDocumentVerificationStatus" AS ENUM (
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'EXPIRED',
  'NOT_REQUIRED'
);

CREATE TYPE "RecruitmentPipelineStage" AS ENUM (
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'OFFER_PENDING',
  'OFFER_SENT',
  'OFFER_ACCEPTED',
  'ONBOARDING',
  'HIRED',
  'REJECTED',
  'WITHDRAWN'
);

CREATE TYPE "EmploymentOfferStatus" AS ENUM (
  'DRAFT',
  'APPROVED',
  'ISSUED',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'WITHDRAWN'
);

CREATE TYPE "PerformanceReviewStatus" AS ENUM (
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'ACKNOWLEDGED',
  'CLOSED'
);

CREATE TYPE "EmployeeCertificateType" AS ENUM (
  'APPOINTMENT_LETTER',
  'JOINING_LETTER',
  'CONFIRMATION_LETTER',
  'EXPERIENCE_CERTIFICATE',
  'RELIEVING_LETTER',
  'PROMOTION_LETTER',
  'SALARY_REVISION_LETTER',
  'EMPLOYMENT_VERIFICATION'
);

-- 2. Employee Code Numbering, Categories, Departments & Designations
CREATE TABLE "employee_number_configs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "prefix" VARCHAR(24) NOT NULL DEFAULT 'EMP-',
  "include_year" BOOLEAN NOT NULL DEFAULT false,
  "padding" INTEGER NOT NULL DEFAULT 6,
  "starting_number" INTEGER NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_number_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_number_configs_school_key" UNIQUE ("school_id"),
  CONSTRAINT "employee_number_configs_padding_check" CHECK ("padding" BETWEEN 3 AND 10),
  CONSTRAINT "employee_number_configs_start_check" CHECK ("starting_number" >= 1),
  CONSTRAINT "employee_number_configs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "key" VARCHAR(48) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "is_teaching" BOOLEAN NOT NULL DEFAULT false,
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_categories_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "employee_categories_school_key" UNIQUE ("school_id", "key"),
  CONSTRAINT "employee_categories_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "hr_departments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "parent_department_id" UUID,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(400),
  "head_employee_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hr_departments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hr_departments_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "hr_departments_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "hr_departments_no_self_parent" CHECK ("parent_department_id" IS NULL OR "parent_department_id" <> "id"),
  CONSTRAINT "hr_departments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hr_departments_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hr_departments_parent_fkey" FOREIGN KEY ("parent_department_id", "school_id") REFERENCES "hr_departments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "hr_departments_lookup_idx" ON "hr_departments"("school_id", "is_active", "parent_department_id");

CREATE TABLE "hr_designations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "category_key" VARCHAR(48) NOT NULL DEFAULT 'NON_TEACHING',
  "hierarchy_level" INTEGER NOT NULL DEFAULT 1,
  "is_teaching_role" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hr_designations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hr_designations_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "hr_designations_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "hr_designations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 3. Permanent Employee Master Identity & Extended Profiles
CREATE TABLE "employees" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_code" VARCHAR(64) NOT NULL,
  "first_name" VARCHAR(100) NOT NULL,
  "middle_name" VARCHAR(100),
  "last_name" VARCHAR(100) NOT NULL,
  "display_name" VARCHAR(220) NOT NULL,
  "normalized_name" VARCHAR(240) NOT NULL,
  "date_of_birth" DATE,
  "gender" VARCHAR(32),
  "photo_asset_id" UUID,
  "official_email" VARCHAR(200),
  "normalized_official_email" VARCHAR(200),
  "personal_phone" VARCHAR(32),
  "normalized_phone" VARCHAR(32),
  "personal_email" VARCHAR(200),
  "category_id" UUID,
  "category_key" VARCHAR(48) NOT NULL DEFAULT 'NON_TEACHING',
  "is_teacher" BOOLEAN NOT NULL DEFAULT false,
  "employment_type" "EmploymentType" NOT NULL DEFAULT 'PERMANENT',
  "joining_date" DATE NOT NULL,
  "status" "EmployeeLifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
  "current_branch_id" UUID,
  "current_department_id" UUID,
  "current_designation_id" UUID,
  "legacy_code" VARCHAR(80),
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),
  CONSTRAINT "employees_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employees_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "employees_school_code_key" UNIQUE ("school_id", "employee_code"),
  CONSTRAINT "employees_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employees_cat_fkey" FOREIGN KEY ("category_id", "school_id") REFERENCES "employee_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employees_branch_fkey" FOREIGN KEY ("current_branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employees_dept_fkey" FOREIGN KEY ("current_department_id", "school_id") REFERENCES "hr_departments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employees_desig_fkey" FOREIGN KEY ("current_designation_id", "school_id") REFERENCES "hr_designations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employees_photo_fkey" FOREIGN KEY ("photo_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "employees_directory_idx" ON "employees"("school_id", "status", "is_teacher", "current_branch_id", "current_department_id");
CREATE INDEX "employees_search_idx" ON "employees"("school_id", "normalized_name", "normalized_official_email");

CREATE TABLE "employee_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "blood_group" VARCHAR(16),
  "nationality" VARCHAR(80),
  "languages_spoken" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "notes" TEXT,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_profiles_emp_key" UNIQUE ("school_id", "employee_id"),
  CONSTRAINT "employee_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_profiles_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "teacher_profiles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "subject_expertise" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "grade_levels" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "certifications" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "languages" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "highest_qualification" VARCHAR(160),
  "years_teaching_experience" NUMERIC(4,1) NOT NULL DEFAULT 0,
  "biography" TEXT,
  "is_class_teacher_eligible" BOOLEAN NOT NULL DEFAULT true,
  "is_academic_coordinator" BOOLEAN NOT NULL DEFAULT false,
  "linked_public_staff_profile_id" UUID,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "teacher_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_profiles_emp_key" UNIQUE ("school_id", "employee_id"),
  CONSTRAINT "teacher_profiles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_profiles_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "teacher_class_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "class_name" VARCHAR(100) NOT NULL,
  "section_name" VARCHAR(60),
  "subject_name" VARCHAR(120),
  "assignment_type" VARCHAR(32) NOT NULL DEFAULT 'SUBJECT_TEACHER',
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING_ASSIGNMENT',
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "teacher_class_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_assignments_type_check" CHECK ("assignment_type" IN ('SUBJECT_TEACHER', 'CLASS_TEACHER', 'SUBSTITUTE', 'ACADEMIC_COORDINATOR', 'DEPARTMENT_HEAD')),
  CONSTRAINT "teacher_assignments_status_check" CHECK ("status" IN ('ACTIVE', 'PENDING_ASSIGNMENT', 'COMPLETED')),
  CONSTRAINT "teacher_assignments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_assignments_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_assignments_session_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_assignments_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_addresses" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "address_type" VARCHAR(32) NOT NULL DEFAULT 'RESIDENTIAL',
  "line_1" VARCHAR(240) NOT NULL,
  "line_2" VARCHAR(200),
  "city" VARCHAR(120) NOT NULL,
  "state_province" VARCHAR(120) NOT NULL,
  "postal_code" VARCHAR(24) NOT NULL,
  "country_code" CHAR(2) NOT NULL DEFAULT 'IN',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_addresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_addresses_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_addresses_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_emergency_contacts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "contact_name" VARCHAR(160) NOT NULL,
  "relationship" VARCHAR(80) NOT NULL,
  "phone" VARCHAR(32) NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_emergency_contacts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_emergency_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_emergency_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Employment Tenures, Contracts, Multi-Branch, Reporting Hierarchy & Qualifications
CREATE TABLE "employment_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "employment_type" "EmploymentType" NOT NULL,
  "branch_id" UUID NOT NULL,
  "department_id" UUID,
  "designation_id" UUID,
  "joining_date" DATE NOT NULL,
  "probation_period_months" INTEGER NOT NULL DEFAULT 0,
  "confirmation_date" DATE,
  "contract_start_date" DATE,
  "contract_end_date" DATE,
  "notice_period_days" INTEGER NOT NULL DEFAULT 30,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "is_rejoin" BOOLEAN NOT NULL DEFAULT false,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employment_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employment_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employment_records_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employment_records_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employment_contracts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "contract_number" VARCHAR(64) NOT NULL,
  "contract_type" "EmploymentType" NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "probation_terms" VARCHAR(400),
  "working_arrangement" VARCHAR(80) NOT NULL DEFAULT 'ONSITE_FULL_TIME',
  "notice_period_days" INTEGER NOT NULL DEFAULT 30,
  "compensation_summary" VARCHAR(240),
  "signed_document_asset_id" UUID,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "renewed_from_id" UUID,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employment_contracts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employment_contracts_num_key" UNIQUE ("school_id", "contract_number"),
  CONSTRAINT "employment_contracts_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employment_contracts_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_branch_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT true,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT "employee_branch_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_branch_assign_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_branch_assign_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_branch_assign_branch_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_reporting_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "manager_employee_id" UUID NOT NULL,
  "reporting_role" VARCHAR(40) NOT NULL DEFAULT 'REPORTING_MANAGER',
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_reporting_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_reporting_no_self" CHECK ("employee_id" <> "manager_employee_id"),
  CONSTRAINT "emp_reporting_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_reporting_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_reporting_mgr_fkey" FOREIGN KEY ("manager_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "emp_reporting_lookup_idx" ON "employee_reporting_assignments"("school_id", "employee_id", "is_active");

CREATE TABLE "employee_qualifications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "qualification" VARCHAR(160) NOT NULL,
  "institution" VARCHAR(200) NOT NULL,
  "specialization" VARCHAR(160),
  "completion_year" SMALLINT NOT NULL,
  "grade_or_score" VARCHAR(40),
  "document_asset_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_qualifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_qual_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_qual_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_experiences" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "organization_name" VARCHAR(200) NOT NULL,
  "designation" VARCHAR(160) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "responsibilities_summary" VARCHAR(600),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_experiences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_exp_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_exp_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_documents" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "category" "EmployeeDocumentCategory" NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "file_asset_id" UUID NOT NULL,
  "verification_status" "EmployeeDocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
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
  CONSTRAINT "employee_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_documents_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_documents_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_documents_asset_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_account_links" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'INVITED',
  "linked_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_account_links_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_account_links_emp_key" UNIQUE ("school_id", "employee_id"),
  CONSTRAINT "employee_account_links_mem_key" UNIQUE ("school_id", "membership_id"),
  CONSTRAINT "employee_account_links_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_account_links_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_account_links_user_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_account_links_mem_fkey" FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_status_history" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "from_status" "EmployeeLifecycleStatus",
  "to_status" "EmployeeLifecycleStatus" NOT NULL,
  "effective_date" DATE NOT NULL,
  "reason" VARCHAR(400) NOT NULL,
  "actor_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_status_hist_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_status_hist_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 5. Recruitment Pipeline, Interviews, Offer Letters & Onboarding
CREATE TABLE "recruitment_requisitions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "requisition_code" VARCHAR(48) NOT NULL,
  "position_title" VARCHAR(180) NOT NULL,
  "department_id" UUID,
  "designation_id" UUID,
  "branch_id" UUID,
  "vacancies" INTEGER NOT NULL DEFAULT 1,
  "employment_type" "EmploymentType" NOT NULL DEFAULT 'PERMANENT',
  "required_qualification" VARCHAR(400) NOT NULL,
  "min_experience_years" INTEGER NOT NULL DEFAULT 0,
  "compensation_band_summary" VARCHAR(160),
  "description" TEXT NOT NULL,
  "hiring_manager_employee_id" UUID,
  "application_deadline" DATE,
  "approval_status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
  "approved_by_user_id" UUID,
  "linked_job_opening_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recruitment_requisitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recruitment_reqs_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "recruitment_reqs_code_key" UNIQUE ("school_id", "requisition_code"),
  CONSTRAINT "recruitment_reqs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "recruitment_reqs_job_fkey" FOREIGN KEY ("linked_job_opening_id", "school_id") REFERENCES "job_openings"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "recruitment_candidates" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "requisition_id" UUID,
  "career_application_id" UUID,
  "candidate_code" VARCHAR(48) NOT NULL,
  "full_name" VARCHAR(160) NOT NULL,
  "email" VARCHAR(200) NOT NULL,
  "phone" VARCHAR(32) NOT NULL,
  "qualifications_summary" VARCHAR(400),
  "experience_years" NUMERIC(4,1) NOT NULL DEFAULT 0,
  "resume_asset_id" UUID,
  "stage" "RecruitmentPipelineStage" NOT NULL DEFAULT 'APPLIED',
  "assigned_reviewer_user_id" UUID,
  "internal_notes" TEXT,
  "converted_employee_id" UUID,
  "converted_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recruitment_candidates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recruitment_cands_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "recruitment_cands_code_key" UNIQUE ("school_id", "candidate_code"),
  CONSTRAINT "recruitment_cands_app_unique" UNIQUE ("school_id", "career_application_id"),
  CONSTRAINT "recruitment_cands_emp_unique" UNIQUE ("school_id", "converted_employee_id"),
  CONSTRAINT "recruitment_cands_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "recruitment_cands_req_fkey" FOREIGN KEY ("requisition_id", "school_id") REFERENCES "recruitment_requisitions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "recruitment_cands_emp_fkey" FOREIGN KEY ("converted_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "recruitment_interviews" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "candidate_id" UUID NOT NULL,
  "round_name" VARCHAR(80) NOT NULL,
  "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
  "interview_type" VARCHAR(32) NOT NULL DEFAULT 'IN_PERSON',
  "location_or_link" VARCHAR(300),
  "interviewer_user_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "evaluation_criteria" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recruitment_interviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recruitment_int_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "recruitment_int_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "recruitment_int_cand_fkey" FOREIGN KEY ("candidate_id", "school_id") REFERENCES "recruitment_candidates"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "recruitment_interview_feedback" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "interview_id" UUID NOT NULL,
  "interviewer_user_id" UUID NOT NULL,
  "rating" SMALLINT NOT NULL,
  "recommendation" VARCHAR(32) NOT NULL,
  "private_notes" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recruitment_feedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recruitment_fb_rating_check" CHECK ("rating" BETWEEN 1 AND 5),
  CONSTRAINT "recruitment_fb_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "recruitment_fb_int_fkey" FOREIGN KEY ("interview_id", "school_id") REFERENCES "recruitment_interviews"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employment_offers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "candidate_id" UUID NOT NULL,
  "offer_number" VARCHAR(64) NOT NULL,
  "position_title" VARCHAR(180) NOT NULL,
  "department_id" UUID,
  "designation_id" UUID,
  "branch_id" UUID,
  "employment_type" "EmploymentType" NOT NULL DEFAULT 'PERMANENT',
  "proposed_joining_date" DATE NOT NULL,
  "valid_until_date" DATE NOT NULL,
  "annual_gross_minor" VARCHAR(19) NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "probation_months" INTEGER NOT NULL DEFAULT 6,
  "signatory_name" VARCHAR(160) NOT NULL DEFAULT '',
  "signatory_title" VARCHAR(120) NOT NULL DEFAULT 'HR Manager',
  "status" "EmploymentOfferStatus" NOT NULL DEFAULT 'DRAFT',
  "immutable_snapshot" JSONB NOT NULL,
  "pdf_file_asset_id" UUID,
  "approved_by_user_id" UUID,
  "issued_at" TIMESTAMPTZ(3),
  "accepted_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employment_offers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employment_offers_num_key" UNIQUE ("school_id", "offer_number"),
  CONSTRAINT "employment_offers_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employment_offers_cand_fkey" FOREIGN KEY ("candidate_id", "school_id") REFERENCES "recruitment_candidates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_onboardings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'IN_PROGRESS',
  "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "employee_onboardings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_onboardings_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "employee_onboardings_emp_key" UNIQUE ("school_id", "employee_id"),
  CONSTRAINT "employee_onboardings_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_onboardings_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_onboarding_tasks" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "onboarding_id" UUID NOT NULL,
  "task_key" VARCHAR(64) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "owner_role" VARCHAR(60),
  "due_date" DATE,
  "is_completed" BOOLEAN NOT NULL DEFAULT false,
  "evidence_note" VARCHAR(400),
  "completed_by_user_id" UUID,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "employee_onboarding_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_onb_tasks_unique" UNIQUE ("school_id", "onboarding_id", "task_key"),
  CONSTRAINT "emp_onb_tasks_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_onb_tasks_onb_fkey" FOREIGN KEY ("onboarding_id", "school_id") REFERENCES "employee_onboardings"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 6. Salary Structures, Effective-Dated Compensation & Encrypted Bank Details
CREATE TABLE "salary_structures" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "payment_frequency" VARCHAR(24) NOT NULL DEFAULT 'MONTHLY',
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "components" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "salary_structures_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "salary_structures_code_key" UNIQUE ("school_id", "code"),
  CONSTRAINT "salary_structures_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_compensations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "salary_structure_id" UUID,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "payment_frequency" VARCHAR(24) NOT NULL DEFAULT 'MONTHLY',
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "earnings_total_minor" VARCHAR(19) NOT NULL,
  "deductions_total_minor" VARCHAR(19) NOT NULL DEFAULT '0',
  "employer_contrib_minor" VARCHAR(19) NOT NULL DEFAULT '0',
  "estimated_net_minor" VARCHAR(19) NOT NULL,
  "components_snapshot" JSONB NOT NULL,
  "revision_reason" VARCHAR(300) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "approved_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_compensations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_comp_dates_check" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from"),
  CONSTRAINT "emp_comp_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_comp_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_comp_struct_fkey" FOREIGN KEY ("salary_structure_id", "school_id") REFERENCES "salary_structures"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "emp_comp_one_active" ON "employee_compensations"("school_id", "employee_id") WHERE "status" = 'ACTIVE' AND "effective_to" IS NULL;

CREATE TABLE "employee_bank_details" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "account_holder_name" VARCHAR(160) NOT NULL,
  "bank_name" VARCHAR(160) NOT NULL,
  "account_number_encrypted" TEXT NOT NULL,
  "account_last4" VARCHAR(4) NOT NULL,
  "routing_code_encrypted" TEXT NOT NULL,
  "routing_last4" VARCHAR(4) NOT NULL,
  "verification_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "updated_by_user_id" UUID,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_bank_details_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_bank_details_emp_key" UNIQUE ("school_id", "employee_id"),
  CONSTRAINT "employee_bank_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_bank_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 7. Performance Reviews, Training, Transfers, Separations, Exit Clearances, ID Cards, Certificates & Bulk Import
CREATE TABLE "employee_performance_reviews" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "review_period_label" VARCHAR(80) NOT NULL,
  "reviewer_user_id" UUID NOT NULL,
  "criteria_scores" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "goals" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "overall_rating" NUMERIC(3,2),
  "reviewer_comments" TEXT,
  "development_plan" TEXT,
  "status" "PerformanceReviewStatus" NOT NULL DEFAULT 'DRAFT',
  "acknowledged_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_performance_reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_perf_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_perf_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_trainings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "category" VARCHAR(60) NOT NULL,
  "organizer" VARCHAR(160) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "completion_status" VARCHAR(24) NOT NULL DEFAULT 'IN_PROGRESS',
  "certificate_asset_id" UUID,
  "cost_estimate_summary" VARCHAR(80),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_trainings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_training_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_training_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_transfers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "action_kind" VARCHAR(24) NOT NULL,
  "from_branch_id" UUID,
  "to_branch_id" UUID,
  "from_department_id" UUID,
  "to_department_id" UUID,
  "from_designation_id" UUID,
  "to_designation_id" UUID,
  "effective_date" DATE NOT NULL,
  "reason" VARCHAR(400) NOT NULL,
  "compensation_id" UUID,
  "approved_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_transfers_kind_check" CHECK ("action_kind" IN ('BRANCH_TRANSFER', 'DEPARTMENT_TRANSFER', 'PROMOTION')),
  CONSTRAINT "emp_transfers_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_transfers_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_separations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "separation_type" VARCHAR(32) NOT NULL,
  "notice_date" DATE NOT NULL,
  "last_working_date" DATE NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'IN_CLEARANCE',
  "approved_by_user_id" UUID,
  "access_revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_separations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_sep_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "emp_sep_type_check" CHECK ("separation_type" IN ('RESIGNATION', 'RETIREMENT', 'CONTRACT_ENDED', 'TERMINATION', 'OTHER')),
  CONSTRAINT "emp_sep_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_sep_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_exit_clearances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "separation_id" UUID NOT NULL,
  "item_key" VARCHAR(64) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "note" VARCHAR(300),
  "cleared_by_user_id" UUID,
  "cleared_at" TIMESTAMPTZ(3),
  CONSTRAINT "employee_exit_clearances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_exit_clr_unique" UNIQUE ("school_id", "separation_id", "item_key"),
  CONSTRAINT "emp_exit_clr_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_exit_clr_sep_fkey" FOREIGN KEY ("separation_id", "school_id") REFERENCES "employee_separations"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_identity_cards" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "card_number" VARCHAR(64) NOT NULL,
  "qr_reference_code" VARCHAR(64) NOT NULL,
  "qr_token_hash" CHAR(64) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "pdf_file_asset_id" UUID,
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" DATE,
  "issued_by_user_id" UUID,
  "revoked_at" TIMESTAMPTZ(3),
  "revocation_reason" VARCHAR(400),
  CONSTRAINT "employee_identity_cards_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_id_cards_num_unique" UNIQUE ("school_id", "card_number"),
  CONSTRAINT "emp_id_cards_qr_unique" UNIQUE ("school_id", "qr_reference_code"),
  CONSTRAINT "emp_id_cards_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_id_cards_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_certificates" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "certificate_type" "EmployeeCertificateType" NOT NULL,
  "certificate_number" VARCHAR(64) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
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
  CONSTRAINT "employee_certificates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_certs_num_unique" UNIQUE ("school_id", "certificate_number"),
  CONSTRAINT "emp_certs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_certs_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_import_batches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "file_name" VARCHAR(255) NOT NULL,
  "file_type" VARCHAR(16) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'UPLOADED',
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "valid_rows" INTEGER NOT NULL DEFAULT 0,
  "invalid_rows" INTEGER NOT NULL DEFAULT 0,
  "imported_rows" INTEGER NOT NULL DEFAULT 0,
  "failed_rows" INTEGER NOT NULL DEFAULT 0,
  "mapping_config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "employee_import_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_import_batches_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "emp_import_batches_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_import_rows" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "batch_id" UUID NOT NULL,
  "row_number" INTEGER NOT NULL,
  "raw_payload" JSONB NOT NULL,
  "normalized_payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "validation_errors" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "duplicate_warning" VARCHAR(300),
  "row_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "created_employee_id" UUID,
  "error_message" VARCHAR(400),
  CONSTRAINT "employee_import_rows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_import_rows_unique" UNIQUE ("school_id", "batch_id", "row_number"),
  CONSTRAINT "emp_import_rows_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_import_rows_batch_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "employee_import_batches"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "employee_custom_field_definitions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "field_key" VARCHAR(64) NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "field_type" VARCHAR(24) NOT NULL,
  "is_required" BOOLEAN NOT NULL DEFAULT false,
  "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
  "options" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_custom_field_defs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_custom_defs_id_school_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "emp_custom_defs_key_unique" UNIQUE ("school_id", "field_key"),
  CONSTRAINT "emp_custom_defs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_custom_field_values" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "field_definition_id" UUID NOT NULL,
  "value_payload" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_custom_field_values_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "emp_custom_vals_unique" UNIQUE ("school_id", "employee_id", "field_definition_id"),
  CONSTRAINT "emp_custom_vals_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "emp_custom_vals_emp_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "emp_custom_vals_def_fkey" FOREIGN KEY ("field_definition_id", "school_id") REFERENCES "employee_custom_field_definitions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 8. Row-Level Security across all Phase 18 HRMS Tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'employee_number_configs',
    'employee_categories',
    'hr_departments',
    'hr_designations',
    'employees',
    'employee_profiles',
    'teacher_profiles',
    'teacher_class_assignments',
    'employee_addresses',
    'employee_emergency_contacts',
    'employment_records',
    'employment_contracts',
    'employee_branch_assignments',
    'employee_reporting_assignments',
    'employee_qualifications',
    'employee_experiences',
    'employee_documents',
    'employee_account_links',
    'employee_status_history',
    'recruitment_requisitions',
    'recruitment_candidates',
    'recruitment_interviews',
    'recruitment_interview_feedback',
    'employment_offers',
    'employee_onboardings',
    'employee_onboarding_tasks',
    'salary_structures',
    'employee_compensations',
    'employee_bank_details',
    'employee_performance_reviews',
    'employee_trainings',
    'employee_transfers',
    'employee_separations',
    'employee_exit_clearances',
    'employee_identity_cards',
    'employee_certificates',
    'employee_import_batches',
    'employee_import_rows',
    'employee_custom_field_definitions',
    'employee_custom_field_values'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      t, t
    );
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "employee_number_configs", "employee_categories", "hr_departments", "hr_designations",
  "employees", "employee_profiles", "teacher_profiles", "teacher_class_assignments",
  "employee_addresses", "employee_emergency_contacts", "employment_records", "employment_contracts",
  "employee_branch_assignments", "employee_reporting_assignments", "employee_qualifications", "employee_experiences",
  "employee_documents", "employee_account_links", "employee_status_history",
  "recruitment_requisitions", "recruitment_candidates", "recruitment_interviews", "recruitment_interview_feedback",
  "employment_offers", "employee_onboardings", "employee_onboarding_tasks",
  "salary_structures", "employee_compensations", "employee_bank_details",
  "employee_performance_reviews", "employee_trainings", "employee_transfers",
  "employee_separations", "employee_exit_clearances", "employee_identity_cards", "employee_certificates",
  "employee_import_batches", "employee_import_rows", "employee_custom_field_definitions", "employee_custom_field_values"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "employee_number_configs", "employee_categories", "hr_departments", "hr_designations",
  "employees", "employee_profiles", "teacher_profiles", "teacher_class_assignments",
  "employee_addresses", "employee_emergency_contacts", "employment_records", "employment_contracts",
  "employee_branch_assignments", "employee_reporting_assignments", "employee_qualifications", "employee_experiences",
  "employee_documents", "employee_account_links", "employee_status_history",
  "recruitment_requisitions", "recruitment_candidates", "recruitment_interviews", "recruitment_interview_feedback",
  "employment_offers", "employee_onboardings", "employee_onboarding_tasks",
  "salary_structures", "employee_compensations", "employee_bank_details",
  "employee_performance_reviews", "employee_trainings", "employee_transfers",
  "employee_separations", "employee_exit_clearances", "employee_identity_cards", "employee_certificates",
  "employee_import_batches", "employee_import_rows", "employee_custom_field_definitions", "employee_custom_field_values"
TO arclivo_backup;

-- 9. Activate Phase 18 HRMS Permissions & Seed Default School Role Grants
INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
)
VALUES
  (gen_random_uuid(), 'employees.import', 'Employees Import', 'Allows bulk employee CSV/XLSX import.', 'employees', 'import', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'employees.export', 'Employees Export', 'Allows authorized employee roster export.', 'employees', 'export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'employees.view_sensitive', 'Employees View Sensitive', 'Allows viewing confidential employee fields.', 'employees', 'view_sensitive', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'employees.manage_documents', 'Employees Manage Documents', 'Allows uploading private employee documents.', 'employees', 'manage_documents', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'employees.verify_documents', 'Employees Verify Documents', 'Allows verifying private employee documents.', 'employees', 'verify_documents', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'employees.manage_accounts', 'Employees Manage Accounts', 'Allows inviting and revoking employee ERP logins.', 'employees', 'manage_accounts', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'teachers.manage', 'Teachers Manage', 'Allows managing extended teacher academic profiles.', 'teachers', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'teachers.manage_assignments', 'Teachers Manage Assignments', 'Allows configuring class/subject teacher foundations.', 'teachers', 'manage_assignments', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.departments.manage', 'HR Departments Manage', 'Allows managing school departments and heads.', 'hr.departments', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.designations.manage', 'HR Designations Manage', 'Allows managing designations and org chart.', 'hr.designations', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.recruitment.view', 'HR Recruitment View', 'Allows viewing recruitment pipeline and interviews.', 'hr.recruitment', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.recruitment.manage', 'HR Recruitment Manage', 'Allows managing requisitions, candidates, and interviews.', 'hr.recruitment', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.recruitment.approve', 'HR Recruitment Approve', 'Allows approving offers and candidate hires.', 'hr.recruitment', 'approve', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.onboarding.manage', 'HR Onboarding Manage', 'Allows tracking employee onboarding tasks.', 'hr.onboarding', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.contracts.manage', 'HR Contracts Manage', 'Allows managing employment contracts.', 'hr.contracts', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.compensation.view', 'HR Compensation View', 'Allows viewing configured salary structures.', 'hr.compensation', 'view', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.compensation.manage', 'HR Compensation Manage', 'Allows assigning salary structures and revisions.', 'hr.compensation', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.compensation.approve', 'HR Compensation Approve', 'Allows approving salary structure revisions.', 'hr.compensation', 'approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.bank_details.view', 'HR Bank Details View', 'Allows viewing masked employee banking records.', 'hr.bank_details', 'view', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.bank_details.manage', 'HR Bank Details Manage', 'Allows recording encrypted employee bank accounts.', 'hr.bank_details', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.performance.view', 'HR Performance View', 'Allows viewing performance review cycles.', 'hr.performance', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.performance.review', 'HR Performance Review', 'Allows conducting and approving performance reviews.', 'hr.performance', 'review', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.training.manage', 'HR Training Manage', 'Allows recording employee professional development.', 'hr.training', 'manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.promotions.manage', 'HR Promotions Manage', 'Allows promoting employee designations.', 'hr.promotions', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.transfers.manage', 'HR Transfers Manage', 'Allows transferring employees between branches or departments.', 'hr.transfers', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.separation.manage', 'HR Separation Manage', 'Allows managing exit clearance checklists.', 'hr.separation', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.separation.approve', 'HR Separation Approve', 'Allows approving employee separation and access revocation.', 'hr.separation', 'approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.id_cards.generate', 'HR ID Cards Generate', 'Allows generating and revoking employee ID cards.', 'hr.id_cards', 'generate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.certificates.issue', 'HR Certificates Issue', 'Allows issuing official employee certificates and letters.', 'hr.certificates', 'issue', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'hr.reports.view', 'HR Reports View', 'Allows viewing workforce, recruitment, and contract reports.', 'hr.reports', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

UPDATE "permissions"
SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'employees.view', 'employees.create', 'employees.update', 'employees.archive',
  'teachers.view', 'teachers.create', 'teachers.update', 'teachers.assign', 'teachers.archive',
  'hr.view', 'hr.onboard', 'hr.recruit'
);

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'HR_MANAGER')
  AND p."key" IN (
    'employees.view', 'employees.create', 'employees.update', 'employees.archive', 'employees.import', 'employees.export',
    'employees.view_sensitive', 'employees.manage_documents', 'employees.verify_documents', 'employees.manage_accounts',
    'teachers.view', 'teachers.create', 'teachers.update', 'teachers.assign', 'teachers.archive', 'teachers.manage', 'teachers.manage_assignments',
    'hr.view', 'hr.onboard', 'hr.recruit', 'hr.departments.manage', 'hr.designations.manage',
    'hr.recruitment.view', 'hr.recruitment.manage', 'hr.recruitment.approve', 'hr.onboarding.manage', 'hr.contracts.manage',
    'hr.compensation.view', 'hr.compensation.manage', 'hr.compensation.approve', 'hr.bank_details.view', 'hr.bank_details.manage',
    'hr.performance.view', 'hr.performance.review', 'hr.training.manage', 'hr.promotions.manage', 'hr.transfers.manage',
    'hr.separation.manage', 'hr.separation.approve', 'hr.id_cards.generate', 'hr.certificates.issue', 'hr.reports.view'
  )
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
