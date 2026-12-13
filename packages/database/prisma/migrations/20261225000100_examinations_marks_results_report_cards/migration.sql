-- Phase 22: Enterprise Examination, Marks, Grading, Report Cards & Result Management
-- Additive schema migration matching packages/database/prisma/schema.prisma

-- 1. Extend FileCategory enum cleanly
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'EXAMINATIONS';

-- 2. Create Phase 22 enums (12 enums)
DO $$ BEGIN CREATE TYPE "ExaminationPattern" AS ENUM ('MARKS_BASED', 'GRADE_BASED', 'COMPETENCY_BASED', 'DESCRIPTIVE', 'WEIGHTED_TERM', 'THEORY_PRACTICAL'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExaminationLifecycleStatus" AS ENUM ('DRAFT', 'CONFIGURED', 'SCHEDULED', 'SCHEDULE_PUBLISHED', 'IN_PROGRESS', 'MARKS_ENTRY', 'MARKS_REVIEW', 'RESULT_CALCULATED', 'RESULT_APPROVED', 'RESULT_PUBLISHED', 'COMPLETED', 'CANCELLED', 'ARCHIVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "AssessmentComponentKind" AS ENUM ('WRITTEN', 'ORAL', 'PRACTICAL', 'PROJECT', 'ASSIGNMENT', 'VIVA', 'CLASSWORK', 'INTERNAL_ASSESSMENT', 'COMPETENCY', 'CO_CURRICULAR'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SchedulePublicationStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'SUPERSEDED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExamAttendanceStatus" AS ENUM ('NOT_MARKED', 'PRESENT', 'ABSENT', 'EXEMPTED', 'DEFERRED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "MarksSubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'LOCKED', 'REOPENED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ResultCalculationRunStatus" AS ENUM ('QUEUED', 'VALIDATING', 'CALCULATING', 'REVIEW_REQUIRED', 'COMPLETED', 'FAILED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "StudentResultStatus" AS ENUM ('PASS', 'FAIL', 'COMPARTMENT', 'INCOMPLETE', 'ABSENT', 'WITHHELD', 'EXEMPTED', 'NOT_APPLICABLE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "RecheckingStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'REVIEW_COMPLETED', 'NO_CHANGE', 'CORRECTION_APPROVED', 'CLOSED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "MarksCorrectionStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'APPLIED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PromotionRecommendationStatus" AS ENUM ('RECOMMENDED_FOR_PROMOTION', 'REVIEW_REQUIRED', 'SUPPLEMENTARY_REQUIRED', 'PROMOTION_APPROVED', 'RETAINED', 'GRADUATION_APPROVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExamAttemptKind" AS ENUM ('REGULAR', 'SUPPLEMENTARY', 'IMPROVEMENT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Create Phase 22 tables (40 tables)
CREATE TABLE IF NOT EXISTS "academic_terms" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "display_order" SMALLINT NOT NULL DEFAULT 1,
    "applicable_grade_ids" JSONB NOT NULL DEFAULT '[]',
    "result_weight_bps" INTEGER NOT NULL DEFAULT 10000,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_types" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(400),
    "default_pattern" "ExaminationPattern" NOT NULL DEFAULT 'MARKS_BASED',
    "contributes_to_annual" BOOLEAN NOT NULL DEFAULT true,
    "default_weight_bps" INTEGER NOT NULL DEFAULT 10000,
    "default_components_json" JSONB NOT NULL DEFAULT '[]',
    "applicable_grade_ids" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "examination_types_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examinations" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "term_id" UUID,
    "exam_type_id" UUID NOT NULL,
    "grading_scale_id" UUID,
    "policy_version_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "pattern" "ExaminationPattern" NOT NULL DEFAULT 'MARKS_BASED',
    "status" "ExaminationLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "result_weight_bps" INTEGER NOT NULL DEFAULT 10000,
    "contributes_to_result" BOOLEAN NOT NULL DEFAULT true,
    "ranking_enabled" BOOLEAN NOT NULL DEFAULT false,
    "instructions" TEXT,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "archived_at" TIMESTAMPTZ(3),

    CONSTRAINT "examinations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_classes" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "class_section_id" UUID,
    "grade_level_id" UUID,
    "stream_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_classes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_subjects" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teaching_group_id" UUID,
    "grading_scale_id" UUID,
    "max_marks" DECIMAL(8,2) NOT NULL,
    "passing_marks" DECIMAL(8,2) NOT NULL,
    "is_compulsory" BOOLEAN NOT NULL DEFAULT true,
    "requires_component_pass" BOOLEAN NOT NULL DEFAULT false,
    "weight_bps" INTEGER NOT NULL DEFAULT 10000,
    "display_order" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "examination_subjects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "assessment_components" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "AssessmentComponentKind" NOT NULL DEFAULT 'WRITTEN',
    "max_marks" DECIMAL(8,2) NOT NULL,
    "passing_marks" DECIMAL(8,2),
    "allow_negative" BOOLEAN NOT NULL DEFAULT false,
    "weight_bps" INTEGER NOT NULL DEFAULT 10000,
    "display_order" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_components_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_policies" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "description" VARCHAR(400),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_policies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_policy_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "policy_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "overall_passing_pct_bps" INTEGER NOT NULL DEFAULT 3300,
    "rounding_mode" VARCHAR(24) NOT NULL DEFAULT 'HALF_UP',
    "absent_scored_zero" BOOLEAN NOT NULL DEFAULT false,
    "gpa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "gpa_method" VARCHAR(32) NOT NULL DEFAULT 'EQUAL_SUBJECT_AVERAGE',
    "max_grace_marks_per_subject" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "supplementary_selection" VARCHAR(32) NOT NULL DEFAULT 'HIGHEST_VALID',
    "min_attendance_pct_bps" INTEGER,
    "policy_snapshot" JSONB NOT NULL DEFAULT '{}',
    "effective_from" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_policy_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_schedule_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" "SchedulePublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "change_summary" VARCHAR(400),
    "approved_by_user_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "published_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(3),
    "is_immutable" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_schedule_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_schedules" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "schedule_version_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "class_section_id" UUID,
    "subject_id" UUID NOT NULL,
    "examination_room_id" UUID,
    "exam_date" DATE NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "session_slot" VARCHAR(24) NOT NULL DEFAULT 'MORNING',
    "instructions" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "examination_schedules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_eligibilities" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "eligible" BOOLEAN NOT NULL DEFAULT true,
    "is_manual_override" BOOLEAN NOT NULL DEFAULT false,
    "attendance_pct_bps" INTEGER,
    "exemption_reason" VARCHAR(400),
    "special_accommodations" VARCHAR(400),
    "reviewed_by_user_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_eligibilities_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_candidates" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "exam_roll_number" VARCHAR(48) NOT NULL,
    "seat_required" BOOLEAN NOT NULL DEFAULT true,
    "accessible_seat" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_candidates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_rooms" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "exam_capacity" INTEGER NOT NULL,
    "rows_count" SMALLINT NOT NULL DEFAULT 5,
    "columns_count" SMALLINT NOT NULL DEFAULT 6,
    "accessible_seats" SMALLINT NOT NULL DEFAULT 0,
    "is_available_for_exam" BOOLEAN NOT NULL DEFAULT true,
    "notes" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "examination_rooms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_seats" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "candidate_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "row_index" SMALLINT NOT NULL,
    "col_index" SMALLINT NOT NULL,
    "seat_code" VARCHAR(24) NOT NULL,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "confirmed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "examination_seats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "invigilator_assignments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "schedule_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "duty_role" VARCHAR(32) NOT NULL DEFAULT 'PRIMARY',
    "status" VARCHAR(24) NOT NULL DEFAULT 'ASSIGNED',
    "notes" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invigilator_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_admit_cards" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "candidate_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "card_number" VARCHAR(64) NOT NULL,
    "qr_verify_hash" CHAR(64) NOT NULL,
    "template_config" JSONB NOT NULL DEFAULT '{}',
    "snapshot_data" JSONB NOT NULL,
    "pdf_file_id" UUID,
    "storage_key" VARCHAR(500),
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "examination_admit_cards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "examination_attendances" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "schedule_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "status" "ExamAttendanceStatus" NOT NULL DEFAULT 'NOT_MARKED',
    "marked_by_user_id" UUID,
    "marked_at" TIMESTAMPTZ(3),
    "remarks" VARCHAR(300),

    CONSTRAINT "examination_attendances_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "marks_submissions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "class_section_id" UUID,
    "subject_id" UUID NOT NULL,
    "teaching_group_id" UUID,
    "assigned_employee_id" UUID,
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "status" "MarksSubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submitted_by_user_id" UUID,
    "submitted_at" TIMESTAMPTZ(3),
    "reviewed_by_user_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "approved_by_user_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "locked_at" TIMESTAMPTZ(3),
    "review_notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "marks_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_examination_attempts" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "attempt_number" SMALLINT NOT NULL DEFAULT 1,
    "attempt_kind" "ExamAttemptKind" NOT NULL DEFAULT 'REGULAR',
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_examination_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "marks_entries" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "submission_id" UUID,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "max_marks_snapshot" DECIMAL(8,2) NOT NULL,
    "obtained_marks" DECIMAL(8,2),
    "grace_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "attendance_status" "ExamAttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "remarks" VARCHAR(300),
    "entered_by_employee_id" UUID,
    "entered_by_user_id" UUID,
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "marks_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "marks_entry_revisions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "marks_entry_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "previous_obtained" DECIMAL(8,2),
    "new_obtained" DECIMAL(8,2),
    "previous_status" "ExamAttendanceStatus" NOT NULL,
    "new_status" "ExamAttendanceStatus" NOT NULL,
    "reason" VARCHAR(400),
    "changed_by_user_id" UUID NOT NULL,
    "changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marks_entry_revisions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "grading_scales" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(400),
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "scale_kind" VARCHAR(24) NOT NULL DEFAULT 'PERCENTAGE',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "grading_scales_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "grade_bands" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "grading_scale_id" UUID NOT NULL,
    "grade_label" VARCHAR(24) NOT NULL,
    "min_score" DECIMAL(6,2) NOT NULL,
    "max_score" DECIMAL(6,2) NOT NULL,
    "max_exclusive" BOOLEAN NOT NULL DEFAULT true,
    "grade_point" DECIMAL(5,2),
    "description" VARCHAR(200),
    "is_passing" BOOLEAN NOT NULL DEFAULT true,
    "display_order" SMALLINT NOT NULL DEFAULT 1,

    CONSTRAINT "grade_bands_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "result_calculation_rules" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "component_weight_json" JSONB NOT NULL DEFAULT '{}',
    "term_weight_json" JSONB NOT NULL DEFAULT '{}',
    "credit_weight_enabled" BOOLEAN NOT NULL DEFAULT false,
    "rounding_precision" SMALLINT NOT NULL DEFAULT 2,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_calculation_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "result_calculation_runs" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "policy_version_id" UUID,
    "grading_scale_id" UUID,
    "calculation_rule_id" UUID,
    "run_number" INTEGER NOT NULL,
    "status" "ResultCalculationRunStatus" NOT NULL DEFAULT 'QUEUED',
    "idempotency_key" VARCHAR(128) NOT NULL,
    "input_snapshot_hash" CHAR(64) NOT NULL,
    "processed_count" INTEGER NOT NULL DEFAULT 0,
    "exception_count" INTEGER NOT NULL DEFAULT 0,
    "failure_reason" VARCHAR(500),
    "triggered_by_user_id" UUID,
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_calculation_runs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "result_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "calculation_run_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "version_hash" CHAR(64) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'CALCULATED',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "superseded_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_examination_results" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "result_version_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "max_marks_total" DECIMAL(10,2) NOT NULL,
    "obtained_marks_total" DECIMAL(10,2) NOT NULL,
    "percentage" DECIMAL(6,2) NOT NULL,
    "overall_grade" VARCHAR(24),
    "gpa" DECIMAL(5,2),
    "cgpa" DECIMAL(5,2),
    "rank_in_class" INTEGER,
    "rank_in_section" INTEGER,
    "status" "StudentResultStatus" NOT NULL DEFAULT 'INCOMPLETE',
    "missing_count" SMALLINT NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_examination_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_subject_results" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "student_result_id" UUID NOT NULL,
    "examination_subject_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "max_marks" DECIMAL(8,2) NOT NULL,
    "obtained_marks" DECIMAL(8,2) NOT NULL,
    "weighted_marks" DECIMAL(8,2),
    "grace_marks_applied" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "percentage" DECIMAL(6,2) NOT NULL,
    "grade" VARCHAR(24),
    "grade_point" DECIMAL(5,2),
    "status" "StudentResultStatus" NOT NULL DEFAULT 'INCOMPLETE',
    "component_breakdown" JSONB NOT NULL DEFAULT '[]',
    "is_missing_assessment" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "student_subject_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "result_approvals" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "result_version_id" UUID NOT NULL,
    "step_role" VARCHAR(48) NOT NULL,
    "decision" VARCHAR(24) NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "comments" VARCHAR(500),
    "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_approvals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "result_publications" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "result_version_id" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "scheduled_for" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),
    "published_by_user_id" UUID,
    "cancelled_at" TIMESTAMPTZ(3),
    "cancelled_reason" VARCHAR(400),
    "affected_student_count" INTEGER NOT NULL DEFAULT 0,
    "publication_snapshot" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_publications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "report_card_templates" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "template_key" VARCHAR(48) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "page_size" VARCHAR(16) NOT NULL DEFAULT 'A4',
    "orientation" VARCHAR(16) NOT NULL DEFAULT 'PORTRAIT',
    "theme_color_hex" VARCHAR(16) NOT NULL DEFAULT '#4F46E5',
    "layout_config" JSONB NOT NULL DEFAULT '{}',
    "is_system_preset" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "report_card_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "report_cards" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "result_version_id" UUID NOT NULL,
    "student_result_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "report_card_number" VARCHAR(64) NOT NULL,
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "snapshot_data" JSONB NOT NULL,
    "snapshot_hash" CHAR(64) NOT NULL,
    "qr_verify_hash" CHAR(64) NOT NULL,
    "pdf_file_id" UUID,
    "storage_key" VARCHAR(500),
    "is_superseded" BOOLEAN NOT NULL DEFAULT false,
    "issued_by_user_id" UUID,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_cards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "report_card_revisions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "report_card_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "change_reason" VARCHAR(400) NOT NULL,
    "snapshot_hash" CHAR(64) NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_card_revisions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_assessment_remarks" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID,
    "remark_role" VARCHAR(32) NOT NULL,
    "co_curricular_json" JSONB NOT NULL DEFAULT '{}',
    "remark_text" TEXT NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "authored_by_employee_id" UUID,
    "approved_by_user_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "student_assessment_remarks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "marks_correction_requests" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "marks_entry_id" UUID NOT NULL,
    "original_marks" DECIMAL(8,2),
    "proposed_marks" DECIMAL(8,2),
    "reason" VARCHAR(500) NOT NULL,
    "status" "MarksCorrectionStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" UUID NOT NULL,
    "reviewed_by_id" UUID,
    "approved_by_id" UUID,
    "decision_notes" VARCHAR(400),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(3),

    CONSTRAINT "marks_correction_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "rechecking_applications" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "student_result_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "status" "RecheckingStatus" NOT NULL DEFAULT 'SUBMITTED',
    "original_marks" DECIMAL(8,2) NOT NULL,
    "revised_marks" DECIMAL(8,2),
    "requested_by_user_id" UUID NOT NULL,
    "reviewer_user_id" UUID,
    "approver_user_id" UUID,
    "review_notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rechecking_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "supplementary_examinations" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "source_exam_id" UUID NOT NULL,
    "supplementary_exam_id" UUID NOT NULL,
    "selection_policy" VARCHAR(32) NOT NULL DEFAULT 'HIGHEST_VALID',
    "eligible_count" INTEGER NOT NULL DEFAULT 0,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplementary_examinations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "promotion_recommendations" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "from_session_id" UUID NOT NULL,
    "to_session_id" UUID,
    "examination_id" UUID,
    "student_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "target_grade_level_id" UUID,
    "target_class_name" VARCHAR(100),
    "status" "PromotionRecommendationStatus" NOT NULL DEFAULT 'REVIEW_REQUIRED',
    "rationale" VARCHAR(500),
    "recommended_by_id" UUID,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "executed_promotion_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_recommendations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "marks_import_batches" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "examination_id" UUID NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "source_file_id" UUID,
    "status" VARCHAR(24) NOT NULL DEFAULT 'PREVIEW',
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "valid_rows" INTEGER NOT NULL DEFAULT 0,
    "invalid_rows" INTEGER NOT NULL DEFAULT 0,
    "imported_rows" INTEGER NOT NULL DEFAULT 0,
    "summary" JSONB NOT NULL DEFAULT '{}',
    "created_by_user_id" UUID,
    "confirmed_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "marks_import_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "marks_import_rows" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "row_number" INTEGER NOT NULL,
    "raw_payload" JSONB NOT NULL,
    "validation_errors" JSONB NOT NULL DEFAULT '[]',
    "row_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "error_message" VARCHAR(400),

    CONSTRAINT "marks_import_rows_pkey" PRIMARY KEY ("id")
);

-- 4. Create Phase 22 indexes
CREATE INDEX IF NOT EXISTS "academic_terms_school_id_academic_session_id_display_order_idx" ON "academic_terms"("school_id", "academic_session_id", "display_order");
CREATE UNIQUE INDEX IF NOT EXISTS "academic_terms_id_school_id_key" ON "academic_terms"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "academic_terms_school_id_academic_session_id_code_key" ON "academic_terms"("school_id", "academic_session_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_types_id_school_id_key" ON "examination_types"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_types_school_id_code_key" ON "examination_types"("school_id", "code");
CREATE INDEX IF NOT EXISTS "examinations_school_id_academic_session_id_branch_id_status_idx" ON "examinations"("school_id", "academic_session_id", "branch_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "examinations_id_school_id_key" ON "examinations"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examinations_school_id_academic_session_id_code_key" ON "examinations"("school_id", "academic_session_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_classes_school_id_examination_id_academic_class_key" ON "examination_classes"("school_id", "examination_id", "academic_class_id", "class_section_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_subjects_id_school_id_key" ON "examination_subjects"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_subjects_school_id_examination_id_academic_clas_key" ON "examination_subjects"("school_id", "examination_id", "academic_class_id", "subject_id");
CREATE UNIQUE INDEX IF NOT EXISTS "assessment_components_id_school_id_key" ON "assessment_components"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "assessment_components_school_id_examination_subject_id_code_key" ON "assessment_components"("school_id", "examination_subject_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_policies_id_school_id_key" ON "examination_policies"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_policies_school_id_code_key" ON "examination_policies"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_policy_versions_id_school_id_key" ON "examination_policy_versions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_policy_versions_school_id_policy_id_version_num_key" ON "examination_policy_versions"("school_id", "policy_id", "version_number");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_schedule_versions_id_school_id_key" ON "examination_schedule_versions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_schedule_versions_school_id_examination_id_vers_key" ON "examination_schedule_versions"("school_id", "examination_id", "version_number");
CREATE INDEX IF NOT EXISTS "examination_schedules_school_id_exam_date_start_minute_end__idx" ON "examination_schedules"("school_id", "exam_date", "start_minute", "end_minute");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_schedules_id_school_id_key" ON "examination_schedules"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_schedules_school_id_schedule_version_id_examina_key" ON "examination_schedules"("school_id", "schedule_version_id", "examination_subject_id", "class_section_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_eligibilities_id_school_id_key" ON "examination_eligibilities"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_eligibilities_school_id_examination_id_student__key" ON "examination_eligibilities"("school_id", "examination_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_candidates_id_school_id_key" ON "examination_candidates"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_candidates_school_id_examination_id_student_id_key" ON "examination_candidates"("school_id", "examination_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_candidates_school_id_examination_id_exam_roll_n_key" ON "examination_candidates"("school_id", "examination_id", "exam_roll_number");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_rooms_id_school_id_key" ON "examination_rooms"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_rooms_school_id_classroom_id_key" ON "examination_rooms"("school_id", "classroom_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_seats_id_school_id_key" ON "examination_seats"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_seats_school_id_examination_id_room_id_row_inde_key" ON "examination_seats"("school_id", "examination_id", "room_id", "row_index", "col_index");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_seats_school_id_examination_id_candidate_id_key" ON "examination_seats"("school_id", "examination_id", "candidate_id");
CREATE UNIQUE INDEX IF NOT EXISTS "invigilator_assignments_id_school_id_key" ON "invigilator_assignments"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "invigilator_assignments_school_id_schedule_id_room_id_emplo_key" ON "invigilator_assignments"("school_id", "schedule_id", "room_id", "employee_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_admit_cards_id_school_id_key" ON "examination_admit_cards"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_admit_cards_school_id_examination_id_candidate__key" ON "examination_admit_cards"("school_id", "examination_id", "candidate_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_admit_cards_school_id_card_number_key" ON "examination_admit_cards"("school_id", "card_number");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_attendances_id_school_id_key" ON "examination_attendances"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "examination_attendances_school_id_schedule_id_student_id_key" ON "examination_attendances"("school_id", "schedule_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_submissions_id_school_id_key" ON "marks_submissions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_submissions_school_id_component_id_class_section_id_t_key" ON "marks_submissions"("school_id", "component_id", "class_section_id", "teaching_group_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_examination_attempts_id_school_id_key" ON "student_examination_attempts"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_examination_attempts_school_id_examination_subject__key" ON "student_examination_attempts"("school_id", "examination_subject_id", "student_id", "attempt_number");
CREATE INDEX IF NOT EXISTS "marks_entries_school_id_examination_id_examination_subject__idx" ON "marks_entries"("school_id", "examination_id", "examination_subject_id", "is_locked");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_entries_id_school_id_key" ON "marks_entries"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_entries_school_id_component_id_student_id_attempt_id_key" ON "marks_entries"("school_id", "component_id", "student_id", "attempt_id");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_entry_revisions_school_id_marks_entry_id_revision_num_key" ON "marks_entry_revisions"("school_id", "marks_entry_id", "revision_number");
CREATE UNIQUE INDEX IF NOT EXISTS "grading_scales_id_school_id_key" ON "grading_scales"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "grading_scales_school_id_code_version_number_key" ON "grading_scales"("school_id", "code", "version_number");
CREATE UNIQUE INDEX IF NOT EXISTS "grade_bands_id_school_id_key" ON "grade_bands"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "grade_bands_school_id_grading_scale_id_grade_label_key" ON "grade_bands"("school_id", "grading_scale_id", "grade_label");
CREATE UNIQUE INDEX IF NOT EXISTS "result_calculation_rules_id_school_id_key" ON "result_calculation_rules"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "result_calculation_rules_school_id_code_key" ON "result_calculation_rules"("school_id", "code");
CREATE UNIQUE INDEX IF NOT EXISTS "result_calculation_runs_id_school_id_key" ON "result_calculation_runs"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "result_calculation_runs_school_id_examination_id_run_number_key" ON "result_calculation_runs"("school_id", "examination_id", "run_number");
CREATE UNIQUE INDEX IF NOT EXISTS "result_calculation_runs_school_id_idempotency_key_key" ON "result_calculation_runs"("school_id", "idempotency_key");
CREATE UNIQUE INDEX IF NOT EXISTS "result_versions_id_school_id_key" ON "result_versions"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "result_versions_school_id_examination_id_version_number_key" ON "result_versions"("school_id", "examination_id", "version_number");
CREATE INDEX IF NOT EXISTS "student_examination_results_school_id_examination_id_studen_idx" ON "student_examination_results"("school_id", "examination_id", "student_id", "is_published");
CREATE UNIQUE INDEX IF NOT EXISTS "student_examination_results_id_school_id_key" ON "student_examination_results"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_examination_results_school_id_result_version_id_stu_key" ON "student_examination_results"("school_id", "result_version_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_subject_results_id_school_id_key" ON "student_subject_results"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_subject_results_school_id_student_result_id_examina_key" ON "student_subject_results"("school_id", "student_result_id", "examination_subject_id");
CREATE INDEX IF NOT EXISTS "result_approvals_school_id_result_version_id_step_role_idx" ON "result_approvals"("school_id", "result_version_id", "step_role");
CREATE UNIQUE INDEX IF NOT EXISTS "result_approvals_id_school_id_key" ON "result_approvals"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "result_publications_id_school_id_key" ON "result_publications"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "result_publications_school_id_result_version_id_key" ON "result_publications"("school_id", "result_version_id");
CREATE UNIQUE INDEX IF NOT EXISTS "report_card_templates_id_school_id_key" ON "report_card_templates"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "report_card_templates_school_id_template_key_key" ON "report_card_templates"("school_id", "template_key");
CREATE UNIQUE INDEX IF NOT EXISTS "report_cards_id_school_id_key" ON "report_cards"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "report_cards_school_id_report_card_number_key" ON "report_cards"("school_id", "report_card_number");
CREATE UNIQUE INDEX IF NOT EXISTS "report_cards_school_id_student_result_id_revision_number_key" ON "report_cards"("school_id", "student_result_id", "revision_number");
CREATE UNIQUE INDEX IF NOT EXISTS "report_card_revisions_school_id_report_card_id_revision_num_key" ON "report_card_revisions"("school_id", "report_card_id", "revision_number");
CREATE INDEX IF NOT EXISTS "student_assessment_remarks_school_id_examination_id_student_idx" ON "student_assessment_remarks"("school_id", "examination_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_assessment_remarks_id_school_id_key" ON "student_assessment_remarks"("id", "school_id");
CREATE INDEX IF NOT EXISTS "marks_correction_requests_school_id_status_created_at_idx" ON "marks_correction_requests"("school_id", "status", "created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_correction_requests_id_school_id_key" ON "marks_correction_requests"("id", "school_id");
CREATE INDEX IF NOT EXISTS "rechecking_applications_school_id_examination_id_status_idx" ON "rechecking_applications"("school_id", "examination_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "rechecking_applications_id_school_id_key" ON "rechecking_applications"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "supplementary_examinations_id_school_id_key" ON "supplementary_examinations"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "supplementary_examinations_school_id_source_exam_id_supplem_key" ON "supplementary_examinations"("school_id", "source_exam_id", "supplementary_exam_id");
CREATE UNIQUE INDEX IF NOT EXISTS "promotion_recommendations_id_school_id_key" ON "promotion_recommendations"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "promotion_recommendations_school_id_from_session_id_student_key" ON "promotion_recommendations"("school_id", "from_session_id", "student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_import_batches_id_school_id_key" ON "marks_import_batches"("id", "school_id");
CREATE UNIQUE INDEX IF NOT EXISTS "marks_import_rows_school_id_batch_id_row_number_key" ON "marks_import_rows"("school_id", "batch_id", "row_number");

-- 5. Create Phase 22 composite tenant-safe foreign keys (ON DELETE RESTRICT)
DO $$ BEGIN ALTER TABLE "academic_terms" ADD CONSTRAINT "academic_terms_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "academic_terms" ADD CONSTRAINT "academic_terms_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_types" ADD CONSTRAINT "examination_types_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_term_id_school_id_fkey" FOREIGN KEY ("term_id", "school_id") REFERENCES "academic_terms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_exam_type_id_school_id_fkey" FOREIGN KEY ("exam_type_id", "school_id") REFERENCES "examination_types"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_grading_scale_id_school_id_fkey" FOREIGN KEY ("grading_scale_id", "school_id") REFERENCES "grading_scales"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examinations" ADD CONSTRAINT "examinations_policy_version_id_school_id_fkey" FOREIGN KEY ("policy_version_id", "school_id") REFERENCES "examination_policy_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_classes" ADD CONSTRAINT "examination_classes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_classes" ADD CONSTRAINT "examination_classes_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_classes" ADD CONSTRAINT "examination_classes_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_classes" ADD CONSTRAINT "examination_classes_class_section_id_school_id_fkey" FOREIGN KEY ("class_section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_classes" ADD CONSTRAINT "examination_classes_grade_level_id_school_id_fkey" FOREIGN KEY ("grade_level_id", "school_id") REFERENCES "grade_levels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_classes" ADD CONSTRAINT "examination_classes_stream_id_school_id_fkey" FOREIGN KEY ("stream_id", "school_id") REFERENCES "academic_streams"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_subjects" ADD CONSTRAINT "examination_subjects_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_subjects" ADD CONSTRAINT "examination_subjects_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_subjects" ADD CONSTRAINT "examination_subjects_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_subjects" ADD CONSTRAINT "examination_subjects_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_subjects" ADD CONSTRAINT "examination_subjects_teaching_group_id_school_id_fkey" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_subjects" ADD CONSTRAINT "examination_subjects_grading_scale_id_school_id_fkey" FOREIGN KEY ("grading_scale_id", "school_id") REFERENCES "grading_scales"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "assessment_components" ADD CONSTRAINT "assessment_components_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "assessment_components" ADD CONSTRAINT "assessment_components_examination_subject_id_school_id_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_policies" ADD CONSTRAINT "examination_policies_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_policy_versions" ADD CONSTRAINT "examination_policy_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_policy_versions" ADD CONSTRAINT "examination_policy_versions_policy_id_school_id_fkey" FOREIGN KEY ("policy_id", "school_id") REFERENCES "examination_policies"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedule_versions" ADD CONSTRAINT "examination_schedule_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedule_versions" ADD CONSTRAINT "examination_schedule_versions_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_schedule_version_id_school_id_fkey" FOREIGN KEY ("schedule_version_id", "school_id") REFERENCES "examination_schedule_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_examination_subject_id_school_id_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_class_section_id_school_id_fkey" FOREIGN KEY ("class_section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_schedules" ADD CONSTRAINT "examination_schedules_examination_room_id_school_id_fkey" FOREIGN KEY ("examination_room_id", "school_id") REFERENCES "examination_rooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_eligibilities" ADD CONSTRAINT "examination_eligibilities_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_eligibilities" ADD CONSTRAINT "examination_eligibilities_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_eligibilities" ADD CONSTRAINT "examination_eligibilities_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_eligibilities" ADD CONSTRAINT "examination_eligibilities_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_candidates" ADD CONSTRAINT "examination_candidates_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_candidates" ADD CONSTRAINT "examination_candidates_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_candidates" ADD CONSTRAINT "examination_candidates_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_candidates" ADD CONSTRAINT "examination_candidates_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_rooms" ADD CONSTRAINT "examination_rooms_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_rooms" ADD CONSTRAINT "examination_rooms_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_rooms" ADD CONSTRAINT "examination_rooms_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_seats" ADD CONSTRAINT "examination_seats_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_seats" ADD CONSTRAINT "examination_seats_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_seats" ADD CONSTRAINT "examination_seats_room_id_school_id_fkey" FOREIGN KEY ("room_id", "school_id") REFERENCES "examination_rooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_seats" ADD CONSTRAINT "examination_seats_candidate_id_school_id_fkey" FOREIGN KEY ("candidate_id", "school_id") REFERENCES "examination_candidates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_seats" ADD CONSTRAINT "examination_seats_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_schedule_id_school_id_fkey" FOREIGN KEY ("schedule_id", "school_id") REFERENCES "examination_schedules"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_room_id_school_id_fkey" FOREIGN KEY ("room_id", "school_id") REFERENCES "examination_rooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_admit_cards" ADD CONSTRAINT "examination_admit_cards_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_admit_cards" ADD CONSTRAINT "examination_admit_cards_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_admit_cards" ADD CONSTRAINT "examination_admit_cards_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_admit_cards" ADD CONSTRAINT "examination_admit_cards_candidate_id_school_id_fkey" FOREIGN KEY ("candidate_id", "school_id") REFERENCES "examination_candidates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_admit_cards" ADD CONSTRAINT "examination_admit_cards_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_admit_cards" ADD CONSTRAINT "examination_admit_cards_pdf_file_id_school_id_fkey" FOREIGN KEY ("pdf_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_attendances" ADD CONSTRAINT "examination_attendances_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_attendances" ADD CONSTRAINT "examination_attendances_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_attendances" ADD CONSTRAINT "examination_attendances_schedule_id_school_id_fkey" FOREIGN KEY ("schedule_id", "school_id") REFERENCES "examination_schedules"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_attendances" ADD CONSTRAINT "examination_attendances_examination_subject_id_school_id_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_attendances" ADD CONSTRAINT "examination_attendances_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "examination_attendances" ADD CONSTRAINT "examination_attendances_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_examination_subject_id_school_id_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_component_id_school_id_fkey" FOREIGN KEY ("component_id", "school_id") REFERENCES "assessment_components"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_class_section_id_school_id_fkey" FOREIGN KEY ("class_section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_teaching_group_id_school_id_fkey" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_submissions" ADD CONSTRAINT "marks_submissions_assigned_employee_id_school_id_fkey" FOREIGN KEY ("assigned_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_attempts" ADD CONSTRAINT "student_examination_attempts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_attempts" ADD CONSTRAINT "student_examination_attempts_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_attempts" ADD CONSTRAINT "student_examination_attempts_examination_subject_id_school_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_attempts" ADD CONSTRAINT "student_examination_attempts_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_examination_subject_id_school_id_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_component_id_school_id_fkey" FOREIGN KEY ("component_id", "school_id") REFERENCES "assessment_components"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_submission_id_school_id_fkey" FOREIGN KEY ("submission_id", "school_id") REFERENCES "marks_submissions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_attempt_id_school_id_fkey" FOREIGN KEY ("attempt_id", "school_id") REFERENCES "student_examination_attempts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entries" ADD CONSTRAINT "marks_entries_entered_by_employee_id_school_id_fkey" FOREIGN KEY ("entered_by_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entry_revisions" ADD CONSTRAINT "marks_entry_revisions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_entry_revisions" ADD CONSTRAINT "marks_entry_revisions_marks_entry_id_school_id_fkey" FOREIGN KEY ("marks_entry_id", "school_id") REFERENCES "marks_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "grading_scales" ADD CONSTRAINT "grading_scales_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "grade_bands" ADD CONSTRAINT "grade_bands_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "grade_bands" ADD CONSTRAINT "grade_bands_grading_scale_id_school_id_fkey" FOREIGN KEY ("grading_scale_id", "school_id") REFERENCES "grading_scales"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_calculation_rules" ADD CONSTRAINT "result_calculation_rules_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_calculation_runs" ADD CONSTRAINT "result_calculation_runs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_calculation_runs" ADD CONSTRAINT "result_calculation_runs_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_calculation_runs" ADD CONSTRAINT "result_calculation_runs_policy_version_id_school_id_fkey" FOREIGN KEY ("policy_version_id", "school_id") REFERENCES "examination_policy_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_calculation_runs" ADD CONSTRAINT "result_calculation_runs_grading_scale_id_school_id_fkey" FOREIGN KEY ("grading_scale_id", "school_id") REFERENCES "grading_scales"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_calculation_runs" ADD CONSTRAINT "result_calculation_runs_calculation_rule_id_school_id_fkey" FOREIGN KEY ("calculation_rule_id", "school_id") REFERENCES "result_calculation_rules"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_calculation_run_id_school_id_fkey" FOREIGN KEY ("calculation_run_id", "school_id") REFERENCES "result_calculation_runs"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_superseded_by_id_school_id_fkey" FOREIGN KEY ("superseded_by_id", "school_id") REFERENCES "result_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_result_version_id_school_id_fkey" FOREIGN KEY ("result_version_id", "school_id") REFERENCES "result_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_student_enrollment_id_school_i_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_examination_results" ADD CONSTRAINT "student_examination_results_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_subject_results" ADD CONSTRAINT "student_subject_results_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_subject_results" ADD CONSTRAINT "student_subject_results_student_result_id_school_id_fkey" FOREIGN KEY ("student_result_id", "school_id") REFERENCES "student_examination_results"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_subject_results" ADD CONSTRAINT "student_subject_results_examination_subject_id_school_id_fkey" FOREIGN KEY ("examination_subject_id", "school_id") REFERENCES "examination_subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_subject_results" ADD CONSTRAINT "student_subject_results_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_subject_results" ADD CONSTRAINT "student_subject_results_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_approvals" ADD CONSTRAINT "result_approvals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_approvals" ADD CONSTRAINT "result_approvals_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_approvals" ADD CONSTRAINT "result_approvals_result_version_id_school_id_fkey" FOREIGN KEY ("result_version_id", "school_id") REFERENCES "result_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_publications" ADD CONSTRAINT "result_publications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_publications" ADD CONSTRAINT "result_publications_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "result_publications" ADD CONSTRAINT "result_publications_result_version_id_school_id_fkey" FOREIGN KEY ("result_version_id", "school_id") REFERENCES "result_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_card_templates" ADD CONSTRAINT "report_card_templates_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_result_version_id_school_id_fkey" FOREIGN KEY ("result_version_id", "school_id") REFERENCES "result_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_student_result_id_school_id_fkey" FOREIGN KEY ("student_result_id", "school_id") REFERENCES "student_examination_results"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_template_id_school_id_fkey" FOREIGN KEY ("template_id", "school_id") REFERENCES "report_card_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_pdf_file_id_school_id_fkey" FOREIGN KEY ("pdf_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_card_revisions" ADD CONSTRAINT "report_card_revisions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_card_revisions" ADD CONSTRAINT "report_card_revisions_report_card_id_school_id_fkey" FOREIGN KEY ("report_card_id", "school_id") REFERENCES "report_cards"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_assessment_remarks" ADD CONSTRAINT "student_assessment_remarks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_assessment_remarks" ADD CONSTRAINT "student_assessment_remarks_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_assessment_remarks" ADD CONSTRAINT "student_assessment_remarks_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_assessment_remarks" ADD CONSTRAINT "student_assessment_remarks_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "student_assessment_remarks" ADD CONSTRAINT "student_assessment_remarks_authored_by_employee_id_school__fkey" FOREIGN KEY ("authored_by_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_correction_requests" ADD CONSTRAINT "marks_correction_requests_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_correction_requests" ADD CONSTRAINT "marks_correction_requests_marks_entry_id_school_id_fkey" FOREIGN KEY ("marks_entry_id", "school_id") REFERENCES "marks_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "rechecking_applications" ADD CONSTRAINT "rechecking_applications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "rechecking_applications" ADD CONSTRAINT "rechecking_applications_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "rechecking_applications" ADD CONSTRAINT "rechecking_applications_student_result_id_school_id_fkey" FOREIGN KEY ("student_result_id", "school_id") REFERENCES "student_examination_results"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "rechecking_applications" ADD CONSTRAINT "rechecking_applications_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "rechecking_applications" ADD CONSTRAINT "rechecking_applications_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "supplementary_examinations" ADD CONSTRAINT "supplementary_examinations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "supplementary_examinations" ADD CONSTRAINT "supplementary_examinations_source_exam_id_school_id_fkey" FOREIGN KEY ("source_exam_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "supplementary_examinations" ADD CONSTRAINT "supplementary_examinations_supplementary_exam_id_school_id_fkey" FOREIGN KEY ("supplementary_exam_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_from_session_id_school_id_fkey" FOREIGN KEY ("from_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_to_session_id_school_id_fkey" FOREIGN KEY ("to_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_enrollment_id_school_id_fkey" FOREIGN KEY ("enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "promotion_recommendations" ADD CONSTRAINT "promotion_recommendations_target_grade_level_id_school_id_fkey" FOREIGN KEY ("target_grade_level_id", "school_id") REFERENCES "grade_levels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_import_batches" ADD CONSTRAINT "marks_import_batches_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_import_batches" ADD CONSTRAINT "marks_import_batches_examination_id_school_id_fkey" FOREIGN KEY ("examination_id", "school_id") REFERENCES "examinations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_import_batches" ADD CONSTRAINT "marks_import_batches_source_file_id_school_id_fkey" FOREIGN KEY ("source_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_import_rows" ADD CONSTRAINT "marks_import_rows_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "marks_import_rows" ADD CONSTRAINT "marks_import_rows_batch_id_school_id_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "marks_import_batches"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 6. Immutability Triggers for Published Results, Report Cards & Locked Marks
CREATE OR REPLACE FUNCTION "prevent_published_result_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Examination result history cannot be deleted; use approved correction versions.';
  END IF;
  IF OLD."is_published" = true AND (
    NEW."obtained_marks_total" IS DISTINCT FROM OLD."obtained_marks_total" OR
    NEW."max_marks_total" IS DISTINCT FROM OLD."max_marks_total" OR
    NEW."percentage" IS DISTINCT FROM OLD."percentage" OR
    NEW."overall_grade" IS DISTINCT FROM OLD."overall_grade" OR
    NEW."status" IS DISTINCT FROM OLD."status"
  ) THEN
    RAISE EXCEPTION 'Published student examination results are immutable; create a revised ResultVersion.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_immutable_published_student_results" ON "student_examination_results";
CREATE TRIGGER "trg_immutable_published_student_results"
BEFORE UPDATE OR DELETE ON "student_examination_results"
FOR EACH ROW EXECUTE FUNCTION "prevent_published_result_mutation"();

CREATE OR REPLACE FUNCTION "prevent_immutable_report_card_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Issued report cards cannot be deleted; issue a new revision.';
  END IF;
  IF (
    NEW."snapshot_hash" IS DISTINCT FROM OLD."snapshot_hash" OR
    NEW."snapshot_data" IS DISTINCT FROM OLD."snapshot_data" OR
    NEW."report_card_number" IS DISTINCT FROM OLD."report_card_number" OR
    NEW."student_result_id" IS DISTINCT FROM OLD."student_result_id"
  ) THEN
    RAISE EXCEPTION 'Issued report card snapshot is immutable; supersede with an authorized revision.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_immutable_report_cards" ON "report_cards";
CREATE TRIGGER "trg_immutable_report_cards"
BEFORE UPDATE OR DELETE ON "report_cards"
FOR EACH ROW EXECUTE FUNCTION "prevent_immutable_report_card_mutation"();

CREATE OR REPLACE FUNCTION "prevent_locked_marks_direct_edit"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Marks history rows cannot be hard-deleted.';
  END IF;
  IF current_setting('app.marks_correction_override', true) IS DISTINCT FROM 'true'
     AND OLD."is_locked" = true AND NEW."is_locked" = true AND (
    NEW."obtained_marks" IS DISTINCT FROM OLD."obtained_marks" OR
    NEW."attendance_status" IS DISTINCT FROM OLD."attendance_status"
  ) THEN
    RAISE EXCEPTION 'Locked marks cannot be edited directly; submit an approved MarksCorrectionRequest or authorized reopen.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_protect_locked_marks" ON "marks_entries";
CREATE TRIGGER "trg_protect_locked_marks"
BEFORE UPDATE OR DELETE ON "marks_entries"
FOR EACH ROW EXECUTE FUNCTION "prevent_locked_marks_direct_edit"();

-- 7. Enforce ENABLE + FORCE ROW LEVEL SECURITY across all 40 Phase 22 tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'academic_terms',
    'examination_types',
    'examinations',
    'examination_classes',
    'examination_subjects',
    'assessment_components',
    'examination_policies',
    'examination_policy_versions',
    'examination_schedule_versions',
    'examination_schedules',
    'examination_eligibilities',
    'examination_candidates',
    'examination_rooms',
    'examination_seats',
    'invigilator_assignments',
    'examination_admit_cards',
    'examination_attendances',
    'marks_submissions',
    'student_examination_attempts',
    'marks_entries',
    'marks_entry_revisions',
    'grading_scales',
    'grade_bands',
    'result_calculation_rules',
    'result_calculation_runs',
    'result_versions',
    'student_examination_results',
    'student_subject_results',
    'result_approvals',
    'result_publications',
    'report_card_templates',
    'report_cards',
    'report_card_revisions',
    'student_assessment_remarks',
    'marks_correction_requests',
    'rechecking_applications',
    'supplementary_examinations',
    'promotion_recommendations',
    'marks_import_batches',
    'marks_import_rows'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', t, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "academic_terms",
  "examination_types",
  "examinations",
  "examination_classes",
  "examination_subjects",
  "assessment_components",
  "examination_policies",
  "examination_policy_versions",
  "examination_schedule_versions",
  "examination_schedules",
  "examination_eligibilities",
  "examination_candidates",
  "examination_rooms",
  "examination_seats",
  "invigilator_assignments",
  "examination_admit_cards",
  "examination_attendances",
  "marks_submissions",
  "student_examination_attempts",
  "marks_entries",
  "marks_entry_revisions",
  "grading_scales",
  "grade_bands",
  "result_calculation_rules",
  "result_calculation_runs",
  "result_versions",
  "student_examination_results",
  "student_subject_results",
  "result_approvals",
  "result_publications",
  "report_card_templates",
  "report_cards",
  "report_card_revisions",
  "student_assessment_remarks",
  "marks_correction_requests",
  "rechecking_applications",
  "supplementary_examinations",
  "promotion_recommendations",
  "marks_import_batches",
  "marks_import_rows"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "academic_terms",
  "examination_types",
  "examinations",
  "examination_classes",
  "examination_subjects",
  "assessment_components",
  "examination_policies",
  "examination_policy_versions",
  "examination_schedule_versions",
  "examination_schedules",
  "examination_eligibilities",
  "examination_candidates",
  "examination_rooms",
  "examination_seats",
  "invigilator_assignments",
  "examination_admit_cards",
  "examination_attendances",
  "marks_submissions",
  "student_examination_attempts",
  "marks_entries",
  "marks_entry_revisions",
  "grading_scales",
  "grade_bands",
  "result_calculation_rules",
  "result_calculation_runs",
  "result_versions",
  "student_examination_results",
  "student_subject_results",
  "result_approvals",
  "result_publications",
  "report_card_templates",
  "report_cards",
  "report_card_revisions",
  "student_assessment_remarks",
  "marks_correction_requests",
  "rechecking_applications",
  "supplementary_examinations",
  "promotion_recommendations",
  "marks_import_batches",
  "marks_import_rows"
TO arclivo_backup;

-- 8. Register & Activate Phase 22 Examination Permissions
UPDATE "permissions" SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "module" IN ('examinations', 'marks', 'results', 'report_cards');

INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at") VALUES
  (gen_random_uuid(), 'school.exams.view', 'Examinations View', 'Allows viewing school examination schedules, policies, and results.', 'examinations', 'school_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'CLASS'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'OWN'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.create', 'Examinations Create', 'Allows creating draft examinations and configuring academic scope.', 'examinations', 'school_create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.configure', 'Examinations Configure', 'Allows configuring academic terms, exam types, policies, and components.', 'examinations', 'configure', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.schedule', 'Examinations Schedule', 'Allows creating and validating examination schedules.', 'examinations', 'school_schedule', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.publish_schedule', 'Publish Examination Schedule', 'Allows approving and publishing immutable examination schedule versions.', 'examinations', 'publish_schedule', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.manage_eligibility', 'Manage Exam Eligibility', 'Allows generating candidate rosters, roll numbers, and exemptions.', 'examinations', 'manage_eligibility', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.manage_seating', 'Manage Exam Seating', 'Allows configuring exam halls and allocating student seats.', 'examinations', 'manage_seating', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.manage_invigilators', 'Manage Invigilators', 'Allows assigning and validating conflict-free invigilator duties.', 'examinations', 'manage_invigilators', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.generate_admit_cards', 'Generate Admit Cards', 'Allows generating and downloading private examination admit card PDFs.', 'examinations', 'generate_admit_cards', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.mark_attendance', 'Mark Exam Attendance', 'Allows recording subject session exam attendance registers.', 'examinations', 'mark_attendance', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'CLASS'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.view', 'View Exam Marks', 'Allows viewing subject marks within authorized assignment scope.', 'marks', 'school_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'CLASS'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.enter', 'Enter Exam Marks', 'Allows entering marks for authorized teaching groups and subjects.', 'marks', 'school_enter', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.import', 'Import Bulk Exam Marks', 'Allows validating and importing CSV/Excel marks sheets.', 'marks', 'school_import', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.submit', 'Submit Exam Marks', 'Allows submitting marks batches for review.', 'marks', 'school_submit', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.review', 'Review Exam Marks', 'Allows reviewing submitted marks and requesting changes.', 'marks', 'school_review', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.approve', 'Approve & Lock Exam Marks', 'Allows approving and locking marks prior to result calculation.', 'marks', 'school_approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.marks.reopen', 'Reopen Locked Exam Marks', 'Allows audited reopening of locked marks submissions.', 'marks', 'school_reopen', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.grading.manage', 'Manage Grading Scales', 'Allows creating and versioning grading scales and grade bands.', 'examinations', 'grading_manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.results.calculate', 'Calculate Exam Results', 'Allows running deterministic result computation batches.', 'results', 'school_calculate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.results.review', 'Review Exam Results', 'Allows reviewing computed result versions prior to executive approval.', 'results', 'school_review', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.results.approve', 'Approve Exam Results', 'Allows executive approval of immutable result versions.', 'results', 'school_approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.results.publish', 'Publish Exam Results', 'Allows publishing or scheduling release of approved results.', 'results', 'school_publish', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.report_cards.manage_templates', 'Manage Report Card Templates', 'Allows configuring structured report card templates.', 'report_cards', 'manage_templates', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.report_cards.generate', 'Generate Report Cards', 'Allows bulk or single generation of immutable report card PDFs.', 'report_cards', 'school_generate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.corrections.request', 'Request Marks Correction or Rechecking', 'Allows requesting audited post-lock marks corrections or rechecking.', 'marks', 'corrections_request', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'OWN'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.corrections.approve', 'Approve Marks Corrections', 'Allows approving post-lock marks corrections and revised result versions.', 'marks', 'corrections_approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.supplementary.manage', 'Manage Supplementary Exams', 'Allows linking supplementary and improvement examinations.', 'examinations', 'supplementary_manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.promotions.recommend', 'Recommend Student Promotions', 'Allows generating and approving result-linked promotion recommendations.', 'results', 'promotions_recommend', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'CLASS'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.reports.view', 'View Examination Reports', 'Allows viewing tabulation registers and performance analytics.', 'results', 'reports_view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.exams.reports.export', 'Export Examination Reports', 'Allows exporting CSV, XLSX, and PDF examination reports.', 'results', 'reports_export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'EXAMINATION_CONTROLLER') AND p."module" IN ('examinations', 'marks', 'results', 'report_cards')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
