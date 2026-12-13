-- Phase 23: Enterprise Homework, Digital Classroom & Learning Management System (LMS)
-- Multi-tenant PostgreSQL tables, strict composite FKs, RLS policies, historical record preservation, and RBAC seeds.

ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'LMS';

-- 1. Phase 23 Enums
CREATE TYPE "LmsContentStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED');

CREATE TYPE "AssignmentType" AS ENUM ('HOMEWORK', 'WORKSHEET', 'PROJECT', 'PRACTICAL', 'ESSAY', 'RESEARCH', 'CLASSWORK', 'OTHER');

CREATE TYPE "AssignmentLifecycleStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'CLOSED', 'ARCHIVED', 'CANCELLED');

CREATE TYPE "SubmissionMode" AS ENUM ('NONE', 'TEXT', 'PHOTO', 'PDF', 'DOCUMENT', 'MULTI_ATTACHMENT', 'OFFLINE_APPROVED');

CREATE TYPE "SubmissionLifecycleStatus" AS ENUM ('NOT_STARTED', 'DRAFT', 'SUBMITTED', 'SUBMITTED_LATE', 'UNDER_REVIEW', 'RETURNED', 'RESUBMITTED', 'GRADED', 'EXCUSED');

CREATE TYPE "LessonPlanStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED', 'COMPLETED', 'RESCHEDULED');

CREATE TYPE "SyllabusProgressStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'REVIEW_REQUIRED');

CREATE TYPE "QuestionType" AS ENUM ('SINGLE_CHOICE_MCQ', 'MULTIPLE_CHOICE_MCQ', 'TRUE_FALSE', 'FILL_IN_BLANK', 'SHORT_ANSWER', 'LONG_ANSWER', 'NUMERIC', 'MATCHING');

CREATE TYPE "QuestionVisibility" AS ENUM ('AUTHOR_ONLY', 'DEPARTMENT', 'SCHOOL_WIDE');

CREATE TYPE "QuizType" AS ENUM ('PRACTICE', 'GRADED', 'REVISION', 'CHAPTER_TEST', 'DIAGNOSTIC');

CREATE TYPE "QuizAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'TIME_EXPIRED', 'GRADED', 'CANCELLED');

CREATE TYPE "DiscussionModerationAction" AS ENUM ('REPORTED', 'HIDDEN', 'RESTORED', 'LOCKED', 'UNLOCKED');

-- 2. Phase 23 LMS Tables
CREATE TABLE "lms_digital_classrooms" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "class_section_id" UUID,
    "teaching_group_id" UUID,
    "subject_id" UUID NOT NULL,
    "primary_teacher_employee_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_digital_classrooms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_learning_courses" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "classroom_id" UUID,
    "academic_class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "created_by_employee_id" UUID,
    "thumbnail_file_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "objectives" JSONB NOT NULL DEFAULT '[]',
    "completion_policy" JSONB NOT NULL DEFAULT '{}',
    "status" "LmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_learning_courses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_course_enrollments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "enrolled_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "lms_course_enrollments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_syllabuses" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "academic_session_id" UUID NOT NULL,
    "course_id" UUID,
    "academic_class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "status" "LmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_syllabuses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_syllabus_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "syllabus_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "change_notes" VARCHAR(400),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_syllabus_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_syllabus_chapters" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "syllabus_version_id" UUID NOT NULL,
    "chapter_number" SMALLINT NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "objectives" JSONB NOT NULL DEFAULT '[]',
    "estimated_minutes" INTEGER NOT NULL DEFAULT 180,
    "weight_bps" INTEGER NOT NULL DEFAULT 1000,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_syllabus_chapters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_syllabus_topics" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "chapter_id" UUID NOT NULL,
    "topic_order" SMALLINT NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "learning_outcome" VARCHAR(500),
    "estimated_minutes" INTEGER NOT NULL DEFAULT 45,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_syllabus_topics_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_digital_lessons" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "chapter_id" UUID,
    "topic_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "summary" VARCHAR(500),
    "display_order" SMALLINT NOT NULL DEFAULT 1,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "status" "LmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "published_revision_id" UUID,
    "scheduled_publish_at" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_digital_lessons_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_lesson_revisions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "blocks_json" JSONB NOT NULL DEFAULT '[]',
    "change_summary" VARCHAR(300),
    "is_approved" BOOLEAN NOT NULL DEFAULT false,
    "authored_by_id" UUID,
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_lesson_revisions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_lesson_resources" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "resource_kind" VARCHAR(32) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "file_asset_id" UUID,
    "external_url" VARCHAR(600),
    "mime_type" VARCHAR(127),
    "duration_seconds" INTEGER,
    "display_order" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_lesson_resources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_learning_materials" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "classroom_id" UUID,
    "subject_id" UUID NOT NULL,
    "chapter_id" UUID,
    "topic_id" UUID,
    "uploaded_by_employee_id" UUID,
    "material_kind" VARCHAR(32) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "file_asset_id" UUID,
    "external_url" VARCHAR(600),
    "status" "LmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_learning_materials_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_content_publications" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "lesson_id" UUID,
    "entity_type" VARCHAR(48) NOT NULL,
    "entity_id" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "scheduled_for" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),
    "published_by_user_id" UUID,
    "cancelled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_content_publications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_grading_rubrics" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" VARCHAR(400),
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "total_max_marks" DECIMAL(8,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_grading_rubrics_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_rubric_criteria" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "rubric_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(400),
    "max_marks" DECIMAL(8,2) NOT NULL,
    "performance_levels" JSONB NOT NULL DEFAULT '[]',
    "display_order" SMALLINT NOT NULL DEFAULT 1,

    CONSTRAINT "lms_rubric_criteria_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "classroom_id" UUID,
    "academic_class_id" UUID NOT NULL,
    "teaching_group_id" UUID,
    "subject_id" UUID NOT NULL,
    "chapter_id" UUID,
    "rubric_id" UUID,
    "created_by_employee_id" UUID,
    "linked_exam_component_id" UUID,
    "assignment_type" "AssignmentType" NOT NULL DEFAULT 'HOMEWORK',
    "is_daily_homework" BOOLEAN NOT NULL DEFAULT false,
    "title" VARCHAR(180) NOT NULL,
    "instructions" TEXT NOT NULL,
    "submission_mode" "SubmissionMode" NOT NULL DEFAULT 'TEXT',
    "is_group_submission" BOOLEAN NOT NULL DEFAULT false,
    "max_marks" DECIMAL(8,2),
    "assigned_date" DATE NOT NULL,
    "available_from" TIMESTAMPTZ(3),
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "allow_late_submission" BOOLEAN NOT NULL DEFAULT false,
    "grace_period_minutes" INTEGER NOT NULL DEFAULT 0,
    "late_penalty_rule" JSONB,
    "allow_resubmission" BOOLEAN NOT NULL DEFAULT true,
    "feedback_visible" BOOLEAN NOT NULL DEFAULT true,
    "status" "AssignmentLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
    "current_version_number" INTEGER NOT NULL DEFAULT 1,
    "published_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignment_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "instructions" TEXT NOT NULL,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "max_marks" DECIMAL(8,2),
    "change_summary" VARCHAR(400),
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_assignment_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignment_audiences" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "audience_type" VARCHAR(32) NOT NULL,
    "target_id" UUID,
    "student_ids_json" JSONB NOT NULL DEFAULT '[]',
    "extended_due_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_assignment_audiences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignment_attachments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "label" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_assignment_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignment_submissions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(128),
    "status" "SubmissionLifecycleStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "text_response" TEXT,
    "external_ref_url" VARCHAR(500),
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "submitted_at" TIMESTAMPTZ(3),
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "late_exception_granted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_assignment_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_submission_revisions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "text_response" TEXT,
    "attachment_ids" JSONB NOT NULL DEFAULT '[]',
    "status_at_save" VARCHAR(32) NOT NULL,
    "saved_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_submission_revisions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_submission_attachments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "label" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_submission_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignment_grades" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "graded_by_employee_id" UUID,
    "grade_status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "obtained_marks" DECIMAL(8,2),
    "max_marks_snapshot" DECIMAL(8,2),
    "letter_grade" VARCHAR(16),
    "rubric_scores_json" JSONB NOT NULL DEFAULT '[]',
    "is_feedback_published" BOOLEAN NOT NULL DEFAULT false,
    "posted_to_exam_entry_id" UUID,
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "graded_at" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),

    CONSTRAINT "lms_assignment_grades_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_assignment_feedbacks" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "feedback_text" TEXT NOT NULL,
    "file_asset_id" UUID,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_assignment_feedbacks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_question_banks" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "chapter_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "visibility" "QuestionVisibility" NOT NULL DEFAULT 'DEPARTMENT',
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_question_banks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_questions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "bank_id" UUID NOT NULL,
    "topic_id" UUID,
    "question_type" "QuestionType" NOT NULL,
    "difficulty" VARCHAR(24) NOT NULL DEFAULT 'MEDIUM',
    "tags" JSONB NOT NULL DEFAULT '[]',
    "visibility" "QuestionVisibility" NOT NULL DEFAULT 'DEPARTMENT',
    "active_version_no" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_question_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "prompt_text" TEXT NOT NULL,
    "image_file_id" UUID,
    "image_alt_text" VARCHAR(300),
    "max_marks" DECIMAL(6,2) NOT NULL,
    "negative_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "partial_credit" BOOLEAN NOT NULL DEFAULT false,
    "numeric_tolerance" DECIMAL(6,4),
    "correct_answer_json" JSONB NOT NULL,
    "explanation_text" TEXT,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_question_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_question_options" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "question_version_id" UUID NOT NULL,
    "option_code" VARCHAR(16) NOT NULL,
    "option_text" TEXT NOT NULL,
    "is_correct" BOOLEAN NOT NULL DEFAULT false,
    "display_order" SMALLINT NOT NULL DEFAULT 1,

    CONSTRAINT "lms_question_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quizzes" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "classroom_id" UUID,
    "course_id" UUID,
    "academic_class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "chapter_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "instructions" TEXT,
    "quiz_type" "QuizType" NOT NULL DEFAULT 'PRACTICE',
    "max_marks" DECIMAL(8,2) NOT NULL,
    "passing_marks" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "duration_minutes" INTEGER NOT NULL DEFAULT 30,
    "attempt_limit" SMALLINT NOT NULL DEFAULT 1,
    "available_from" TIMESTAMPTZ(3),
    "available_until" TIMESTAMPTZ(3),
    "randomize_questions" BOOLEAN NOT NULL DEFAULT false,
    "randomize_options" BOOLEAN NOT NULL DEFAULT false,
    "release_answers_mode" VARCHAR(32) NOT NULL DEFAULT 'AFTER_GRADING',
    "negative_marking" BOOLEAN NOT NULL DEFAULT false,
    "status" "LmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "published_version_id" UUID,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_quizzes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quiz_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "quiz_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "total_marks" DECIMAL(8,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_quiz_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quiz_questions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "quiz_version_id" UUID NOT NULL,
    "question_version_id" UUID NOT NULL,
    "display_order" SMALLINT NOT NULL,
    "marks_override" DECIMAL(6,2),
    "is_required" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "lms_quiz_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quiz_attempts" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "quiz_id" UUID NOT NULL,
    "quiz_version_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "attempt_number" SMALLINT NOT NULL,
    "status" "QuizAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline_at" TIMESTAMPTZ(3) NOT NULL,
    "extra_time_minutes" INTEGER NOT NULL DEFAULT 0,
    "submitted_at" TIMESTAMPTZ(3),
    "idempotency_key" VARCHAR(128),
    "last_saved_at" TIMESTAMPTZ(3),

    CONSTRAINT "lms_quiz_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quiz_attempt_questions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "question_version_id" UUID NOT NULL,
    "display_order" SMALLINT NOT NULL,
    "option_order_json" JSONB NOT NULL DEFAULT '[]',
    "max_marks" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "lms_quiz_attempt_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quiz_answers" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "attempt_question_id" UUID NOT NULL,
    "answer_payload_json" JSONB NOT NULL,
    "is_auto_graded" BOOLEAN NOT NULL DEFAULT false,
    "awarded_marks" DECIMAL(6,2),
    "teacher_comment" VARCHAR(500),
    "saved_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "graded_at" TIMESTAMPTZ(3),

    CONSTRAINT "lms_quiz_answers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_quiz_results" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "objective_marks" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "subjective_marks" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "total_marks" DECIMAL(8,2) NOT NULL,
    "max_marks" DECIMAL(8,2) NOT NULL,
    "percentage" DECIMAL(6,2) NOT NULL,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "pending_manual_review" BOOLEAN NOT NULL DEFAULT false,
    "result_published" BOOLEAN NOT NULL DEFAULT false,
    "calculated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_quiz_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_teacher_lesson_plans" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "academic_class_id" UUID NOT NULL,
    "class_section_id" UUID,
    "teaching_group_id" UUID,
    "subject_id" UUID NOT NULL,
    "chapter_id" UUID,
    "topic_id" UUID,
    "plan_granularity" VARCHAR(24) NOT NULL DEFAULT 'DAILY',
    "planned_date" DATE NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "objectives" TEXT,
    "teaching_method" VARCHAR(160),
    "assessment_notes" VARCHAR(400),
    "status" "LessonPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "reviewer_comments" VARCHAR(400),
    "approved_by_user_id" UUID,
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_teacher_lesson_plans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_lesson_plan_activities" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "lesson_plan_id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "duration_mins" SMALLINT NOT NULL DEFAULT 15,
    "notes" TEXT,
    "display_order" SMALLINT NOT NULL DEFAULT 1,

    CONSTRAINT "lms_lesson_plan_activities_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_syllabus_progress" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "chapter_id" UUID NOT NULL,
    "teacher_employee_id" UUID NOT NULL,
    "status" "SyllabusProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "completed_topics" INTEGER NOT NULL DEFAULT 0,
    "total_topics" INTEGER NOT NULL DEFAULT 0,
    "completion_pct_bps" INTEGER NOT NULL DEFAULT 0,
    "planned_finish_at" DATE,
    "actual_finished_at" DATE,
    "teaching_notes" VARCHAR(500),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_syllabus_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_student_lesson_progress" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "lesson_revision_id" UUID,
    "student_id" UUID NOT NULL,
    "student_enrollment_id" UUID NOT NULL,
    "first_opened_at" TIMESTAMPTZ(3),
    "explicit_completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_student_lesson_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_learning_discussions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "class_section_id" UUID,
    "teaching_group_id" UUID,
    "chapter_id" UUID,
    "lesson_id" UUID,
    "title" VARCHAR(180) NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "is_announcement" BOOLEAN NOT NULL DEFAULT false,
    "is_resolved" BOOLEAN NOT NULL DEFAULT false,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lms_learning_discussions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_discussion_messages" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "discussion_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "author_role_hint" VARCHAR(24) NOT NULL,
    "message_body" TEXT NOT NULL,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "hidden_reason" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_discussion_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_discussion_moderation_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "discussion_id" UUID NOT NULL,
    "message_id" UUID,
    "action" "DiscussionModerationAction" NOT NULL,
    "reason" VARCHAR(400) NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_discussion_moderation_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_calendar_entries" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "academic_session_id" UUID NOT NULL,
    "classroom_id" UUID,
    "entry_kind" VARCHAR(32) NOT NULL,
    "entity_id" UUID,
    "title" VARCHAR(180) NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_calendar_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lms_export_jobs" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "job_kind" VARCHAR(48) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    "output_file_id" UUID,
    "result_summary" JSONB,
    "requested_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "lms_export_jobs_pkey" PRIMARY KEY ("id")
);

-- 3. Phase 23 Indexes
CREATE INDEX "lms_digital_classrooms_school_id_branch_id_academic_session_idx" ON "lms_digital_classrooms"("school_id", "branch_id", "academic_session_id", "academic_class_id", "subject_id");
CREATE UNIQUE INDEX "lms_digital_classrooms_id_school_id_key" ON "lms_digital_classrooms"("id", "school_id");
CREATE UNIQUE INDEX "lms_digital_classrooms_school_id_academic_session_id_code_key" ON "lms_digital_classrooms"("school_id", "academic_session_id", "code");
CREATE INDEX "lms_learning_courses_school_id_academic_session_id_status_idx" ON "lms_learning_courses"("school_id", "academic_session_id", "status");
CREATE UNIQUE INDEX "lms_learning_courses_id_school_id_key" ON "lms_learning_courses"("id", "school_id");
CREATE UNIQUE INDEX "lms_learning_courses_school_id_academic_session_id_code_key" ON "lms_learning_courses"("school_id", "academic_session_id", "code");
CREATE UNIQUE INDEX "lms_course_enrollments_id_school_id_key" ON "lms_course_enrollments"("id", "school_id");
CREATE UNIQUE INDEX "lms_course_enrollments_school_id_course_id_student_id_key" ON "lms_course_enrollments"("school_id", "course_id", "student_id");
CREATE UNIQUE INDEX "lms_syllabuses_id_school_id_key" ON "lms_syllabuses"("id", "school_id");
CREATE UNIQUE INDEX "lms_syllabuses_school_id_academic_session_id_code_key" ON "lms_syllabuses"("school_id", "academic_session_id", "code");
CREATE UNIQUE INDEX "lms_syllabus_versions_id_school_id_key" ON "lms_syllabus_versions"("id", "school_id");
CREATE UNIQUE INDEX "lms_syllabus_versions_school_id_syllabus_id_version_number_key" ON "lms_syllabus_versions"("school_id", "syllabus_id", "version_number");
CREATE UNIQUE INDEX "lms_syllabus_chapters_id_school_id_key" ON "lms_syllabus_chapters"("id", "school_id");
CREATE UNIQUE INDEX "lms_syllabus_chapters_school_id_syllabus_version_id_chapter_key" ON "lms_syllabus_chapters"("school_id", "syllabus_version_id", "chapter_number");
CREATE UNIQUE INDEX "lms_syllabus_topics_id_school_id_key" ON "lms_syllabus_topics"("id", "school_id");
CREATE UNIQUE INDEX "lms_syllabus_topics_school_id_chapter_id_topic_order_key" ON "lms_syllabus_topics"("school_id", "chapter_id", "topic_order");
CREATE INDEX "lms_digital_lessons_school_id_course_id_status_display_orde_idx" ON "lms_digital_lessons"("school_id", "course_id", "status", "display_order");
CREATE UNIQUE INDEX "lms_digital_lessons_id_school_id_key" ON "lms_digital_lessons"("id", "school_id");
CREATE UNIQUE INDEX "lms_digital_lessons_school_id_course_id_code_key" ON "lms_digital_lessons"("school_id", "course_id", "code");
CREATE UNIQUE INDEX "lms_lesson_revisions_id_school_id_key" ON "lms_lesson_revisions"("id", "school_id");
CREATE UNIQUE INDEX "lms_lesson_revisions_school_id_lesson_id_revision_number_key" ON "lms_lesson_revisions"("school_id", "lesson_id", "revision_number");
CREATE UNIQUE INDEX "lms_lesson_resources_id_school_id_key" ON "lms_lesson_resources"("id", "school_id");
CREATE INDEX "lms_learning_materials_school_id_subject_id_status_created__idx" ON "lms_learning_materials"("school_id", "subject_id", "status", "created_at");
CREATE UNIQUE INDEX "lms_learning_materials_id_school_id_key" ON "lms_learning_materials"("id", "school_id");
CREATE INDEX "lms_content_publications_school_id_entity_type_entity_id_st_idx" ON "lms_content_publications"("school_id", "entity_type", "entity_id", "status");
CREATE UNIQUE INDEX "lms_content_publications_id_school_id_key" ON "lms_content_publications"("id", "school_id");
CREATE UNIQUE INDEX "lms_grading_rubrics_id_school_id_key" ON "lms_grading_rubrics"("id", "school_id");
CREATE UNIQUE INDEX "lms_grading_rubrics_school_id_code_version_number_key" ON "lms_grading_rubrics"("school_id", "code", "version_number");
CREATE UNIQUE INDEX "lms_rubric_criteria_id_school_id_key" ON "lms_rubric_criteria"("id", "school_id");
CREATE INDEX "lms_assignments_school_id_academic_session_id_branch_id_sta_idx" ON "lms_assignments"("school_id", "academic_session_id", "branch_id", "status", "due_at");
CREATE UNIQUE INDEX "lms_assignments_id_school_id_key" ON "lms_assignments"("id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_versions_id_school_id_key" ON "lms_assignment_versions"("id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_versions_school_id_assignment_id_version_num_key" ON "lms_assignment_versions"("school_id", "assignment_id", "version_number");
CREATE UNIQUE INDEX "lms_assignment_audiences_id_school_id_key" ON "lms_assignment_audiences"("id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_attachments_id_school_id_key" ON "lms_assignment_attachments"("id", "school_id");
CREATE INDEX "lms_assignment_submissions_school_id_assignment_id_status_idx" ON "lms_assignment_submissions"("school_id", "assignment_id", "status");
CREATE UNIQUE INDEX "lms_assignment_submissions_id_school_id_key" ON "lms_assignment_submissions"("id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_submissions_school_id_assignment_id_student__key" ON "lms_assignment_submissions"("school_id", "assignment_id", "student_id");
CREATE UNIQUE INDEX "lms_assignment_submissions_school_id_idempotency_key_key" ON "lms_assignment_submissions"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "lms_submission_revisions_id_school_id_key" ON "lms_submission_revisions"("id", "school_id");
CREATE UNIQUE INDEX "lms_submission_revisions_school_id_submission_id_revision_n_key" ON "lms_submission_revisions"("school_id", "submission_id", "revision_number");
CREATE UNIQUE INDEX "lms_submission_attachments_id_school_id_key" ON "lms_submission_attachments"("id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_grades_id_school_id_key" ON "lms_assignment_grades"("id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_grades_school_id_submission_id_key" ON "lms_assignment_grades"("school_id", "submission_id");
CREATE UNIQUE INDEX "lms_assignment_grades_submission_id_school_id_key" ON "lms_assignment_grades"("submission_id", "school_id");
CREATE UNIQUE INDEX "lms_assignment_feedbacks_id_school_id_key" ON "lms_assignment_feedbacks"("id", "school_id");
CREATE UNIQUE INDEX "lms_question_banks_id_school_id_key" ON "lms_question_banks"("id", "school_id");
CREATE UNIQUE INDEX "lms_question_banks_school_id_code_key" ON "lms_question_banks"("school_id", "code");
CREATE INDEX "lms_questions_school_id_bank_id_question_type_difficulty_idx" ON "lms_questions"("school_id", "bank_id", "question_type", "difficulty");
CREATE UNIQUE INDEX "lms_questions_id_school_id_key" ON "lms_questions"("id", "school_id");
CREATE UNIQUE INDEX "lms_question_versions_id_school_id_key" ON "lms_question_versions"("id", "school_id");
CREATE UNIQUE INDEX "lms_question_versions_school_id_question_id_version_number_key" ON "lms_question_versions"("school_id", "question_id", "version_number");
CREATE UNIQUE INDEX "lms_question_options_id_school_id_key" ON "lms_question_options"("id", "school_id");
CREATE UNIQUE INDEX "lms_question_options_school_id_question_version_id_option_c_key" ON "lms_question_options"("school_id", "question_version_id", "option_code");
CREATE INDEX "lms_quizzes_school_id_academic_class_id_subject_id_status_idx" ON "lms_quizzes"("school_id", "academic_class_id", "subject_id", "status");
CREATE UNIQUE INDEX "lms_quizzes_id_school_id_key" ON "lms_quizzes"("id", "school_id");
CREATE UNIQUE INDEX "lms_quizzes_school_id_academic_session_id_code_key" ON "lms_quizzes"("school_id", "academic_session_id", "code");
CREATE UNIQUE INDEX "lms_quiz_versions_id_school_id_key" ON "lms_quiz_versions"("id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_versions_school_id_quiz_id_version_number_key" ON "lms_quiz_versions"("school_id", "quiz_id", "version_number");
CREATE UNIQUE INDEX "lms_quiz_questions_id_school_id_key" ON "lms_quiz_questions"("id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_questions_school_id_quiz_version_id_question_versi_key" ON "lms_quiz_questions"("school_id", "quiz_version_id", "question_version_id");
CREATE UNIQUE INDEX "lms_quiz_attempts_id_school_id_key" ON "lms_quiz_attempts"("id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_attempts_school_id_quiz_id_student_id_attempt_numb_key" ON "lms_quiz_attempts"("school_id", "quiz_id", "student_id", "attempt_number");
CREATE UNIQUE INDEX "lms_quiz_attempts_school_id_idempotency_key_key" ON "lms_quiz_attempts"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "lms_quiz_attempt_questions_id_school_id_key" ON "lms_quiz_attempt_questions"("id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_attempt_questions_school_id_attempt_id_question_ve_key" ON "lms_quiz_attempt_questions"("school_id", "attempt_id", "question_version_id");
CREATE UNIQUE INDEX "lms_quiz_answers_id_school_id_key" ON "lms_quiz_answers"("id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_answers_school_id_attempt_question_id_key" ON "lms_quiz_answers"("school_id", "attempt_question_id");
CREATE UNIQUE INDEX "lms_quiz_answers_attempt_question_id_school_id_key" ON "lms_quiz_answers"("attempt_question_id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_results_id_school_id_key" ON "lms_quiz_results"("id", "school_id");
CREATE UNIQUE INDEX "lms_quiz_results_school_id_attempt_id_key" ON "lms_quiz_results"("school_id", "attempt_id");
CREATE UNIQUE INDEX "lms_quiz_results_attempt_id_school_id_key" ON "lms_quiz_results"("attempt_id", "school_id");
CREATE INDEX "lms_teacher_lesson_plans_school_id_employee_id_planned_date_idx" ON "lms_teacher_lesson_plans"("school_id", "employee_id", "planned_date", "status");
CREATE UNIQUE INDEX "lms_teacher_lesson_plans_id_school_id_key" ON "lms_teacher_lesson_plans"("id", "school_id");
CREATE UNIQUE INDEX "lms_lesson_plan_activities_id_school_id_key" ON "lms_lesson_plan_activities"("id", "school_id");
CREATE UNIQUE INDEX "lms_syllabus_progress_id_school_id_key" ON "lms_syllabus_progress"("id", "school_id");
CREATE UNIQUE INDEX "lms_syllabus_progress_school_id_chapter_id_teacher_employee_key" ON "lms_syllabus_progress"("school_id", "chapter_id", "teacher_employee_id");
CREATE UNIQUE INDEX "lms_student_lesson_progress_id_school_id_key" ON "lms_student_lesson_progress"("id", "school_id");
CREATE UNIQUE INDEX "lms_student_lesson_progress_school_id_lesson_id_student_id_key" ON "lms_student_lesson_progress"("school_id", "lesson_id", "student_id");
CREATE INDEX "lms_learning_discussions_school_id_classroom_id_created_at_idx" ON "lms_learning_discussions"("school_id", "classroom_id", "created_at");
CREATE UNIQUE INDEX "lms_learning_discussions_id_school_id_key" ON "lms_learning_discussions"("id", "school_id");
CREATE INDEX "lms_discussion_messages_school_id_discussion_id_created_at_idx" ON "lms_discussion_messages"("school_id", "discussion_id", "created_at");
CREATE UNIQUE INDEX "lms_discussion_messages_id_school_id_key" ON "lms_discussion_messages"("id", "school_id");
CREATE UNIQUE INDEX "lms_discussion_moderation_events_id_school_id_key" ON "lms_discussion_moderation_events"("id", "school_id");
CREATE INDEX "lms_calendar_entries_school_id_branch_id_starts_at_ends_at_idx" ON "lms_calendar_entries"("school_id", "branch_id", "starts_at", "ends_at");
CREATE UNIQUE INDEX "lms_calendar_entries_id_school_id_key" ON "lms_calendar_entries"("id", "school_id");
CREATE UNIQUE INDEX "lms_export_jobs_id_school_id_key" ON "lms_export_jobs"("id", "school_id");
CREATE UNIQUE INDEX "lms_export_jobs_school_id_idempotency_key_key" ON "lms_export_jobs"("school_id", "idempotency_key");

-- 4. Phase 23 Foreign Keys
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_class_section_id_school_id_fkey" FOREIGN KEY ("class_section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_teaching_group_id_school_id_fkey" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_classrooms" ADD CONSTRAINT "lms_digital_classrooms_primary_teacher_employee_id_school__fkey" FOREIGN KEY ("primary_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "lms_digital_classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_created_by_employee_id_school_id_fkey" FOREIGN KEY ("created_by_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_courses" ADD CONSTRAINT "lms_learning_courses_thumbnail_file_id_school_id_fkey" FOREIGN KEY ("thumbnail_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_course_enrollments" ADD CONSTRAINT "lms_course_enrollments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_course_enrollments" ADD CONSTRAINT "lms_course_enrollments_course_id_school_id_fkey" FOREIGN KEY ("course_id", "school_id") REFERENCES "lms_learning_courses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_course_enrollments" ADD CONSTRAINT "lms_course_enrollments_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_course_enrollments" ADD CONSTRAINT "lms_course_enrollments_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabuses" ADD CONSTRAINT "lms_syllabuses_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabuses" ADD CONSTRAINT "lms_syllabuses_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabuses" ADD CONSTRAINT "lms_syllabuses_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabuses" ADD CONSTRAINT "lms_syllabuses_course_id_school_id_fkey" FOREIGN KEY ("course_id", "school_id") REFERENCES "lms_learning_courses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabuses" ADD CONSTRAINT "lms_syllabuses_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabuses" ADD CONSTRAINT "lms_syllabuses_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_versions" ADD CONSTRAINT "lms_syllabus_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_versions" ADD CONSTRAINT "lms_syllabus_versions_syllabus_id_school_id_fkey" FOREIGN KEY ("syllabus_id", "school_id") REFERENCES "lms_syllabuses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_chapters" ADD CONSTRAINT "lms_syllabus_chapters_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_chapters" ADD CONSTRAINT "lms_syllabus_chapters_syllabus_version_id_school_id_fkey" FOREIGN KEY ("syllabus_version_id", "school_id") REFERENCES "lms_syllabus_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_topics" ADD CONSTRAINT "lms_syllabus_topics_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_topics" ADD CONSTRAINT "lms_syllabus_topics_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_lessons" ADD CONSTRAINT "lms_digital_lessons_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_lessons" ADD CONSTRAINT "lms_digital_lessons_course_id_school_id_fkey" FOREIGN KEY ("course_id", "school_id") REFERENCES "lms_learning_courses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_lessons" ADD CONSTRAINT "lms_digital_lessons_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_digital_lessons" ADD CONSTRAINT "lms_digital_lessons_topic_id_school_id_fkey" FOREIGN KEY ("topic_id", "school_id") REFERENCES "lms_syllabus_topics"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_revisions" ADD CONSTRAINT "lms_lesson_revisions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_revisions" ADD CONSTRAINT "lms_lesson_revisions_lesson_id_school_id_fkey" FOREIGN KEY ("lesson_id", "school_id") REFERENCES "lms_digital_lessons"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_resources" ADD CONSTRAINT "lms_lesson_resources_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_resources" ADD CONSTRAINT "lms_lesson_resources_lesson_id_school_id_fkey" FOREIGN KEY ("lesson_id", "school_id") REFERENCES "lms_digital_lessons"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_resources" ADD CONSTRAINT "lms_lesson_resources_file_asset_id_school_id_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "lms_digital_classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_topic_id_school_id_fkey" FOREIGN KEY ("topic_id", "school_id") REFERENCES "lms_syllabus_topics"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_uploaded_by_employee_id_school_id_fkey" FOREIGN KEY ("uploaded_by_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_materials" ADD CONSTRAINT "lms_learning_materials_file_asset_id_school_id_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_content_publications" ADD CONSTRAINT "lms_content_publications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_content_publications" ADD CONSTRAINT "lms_content_publications_lesson_id_school_id_fkey" FOREIGN KEY ("lesson_id", "school_id") REFERENCES "lms_digital_lessons"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_grading_rubrics" ADD CONSTRAINT "lms_grading_rubrics_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_rubric_criteria" ADD CONSTRAINT "lms_rubric_criteria_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_rubric_criteria" ADD CONSTRAINT "lms_rubric_criteria_rubric_id_school_id_fkey" FOREIGN KEY ("rubric_id", "school_id") REFERENCES "lms_grading_rubrics"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "lms_digital_classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_teaching_group_id_school_id_fkey" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_rubric_id_school_id_fkey" FOREIGN KEY ("rubric_id", "school_id") REFERENCES "lms_grading_rubrics"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_created_by_employee_id_school_id_fkey" FOREIGN KEY ("created_by_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignments" ADD CONSTRAINT "lms_assignments_linked_exam_component_id_school_id_fkey" FOREIGN KEY ("linked_exam_component_id", "school_id") REFERENCES "assessment_components"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_versions" ADD CONSTRAINT "lms_assignment_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_versions" ADD CONSTRAINT "lms_assignment_versions_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "lms_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_audiences" ADD CONSTRAINT "lms_assignment_audiences_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_audiences" ADD CONSTRAINT "lms_assignment_audiences_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "lms_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_attachments" ADD CONSTRAINT "lms_assignment_attachments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_attachments" ADD CONSTRAINT "lms_assignment_attachments_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "lms_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_attachments" ADD CONSTRAINT "lms_assignment_attachments_file_asset_id_school_id_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_submissions" ADD CONSTRAINT "lms_assignment_submissions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_submissions" ADD CONSTRAINT "lms_assignment_submissions_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "lms_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_submissions" ADD CONSTRAINT "lms_assignment_submissions_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_submissions" ADD CONSTRAINT "lms_assignment_submissions_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_submission_revisions" ADD CONSTRAINT "lms_submission_revisions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_submission_revisions" ADD CONSTRAINT "lms_submission_revisions_submission_id_school_id_fkey" FOREIGN KEY ("submission_id", "school_id") REFERENCES "lms_assignment_submissions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_submission_attachments" ADD CONSTRAINT "lms_submission_attachments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_submission_attachments" ADD CONSTRAINT "lms_submission_attachments_submission_id_school_id_fkey" FOREIGN KEY ("submission_id", "school_id") REFERENCES "lms_assignment_submissions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_submission_attachments" ADD CONSTRAINT "lms_submission_attachments_file_asset_id_school_id_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_grades" ADD CONSTRAINT "lms_assignment_grades_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_grades" ADD CONSTRAINT "lms_assignment_grades_assignment_id_school_id_fkey" FOREIGN KEY ("assignment_id", "school_id") REFERENCES "lms_assignments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_grades" ADD CONSTRAINT "lms_assignment_grades_submission_id_school_id_fkey" FOREIGN KEY ("submission_id", "school_id") REFERENCES "lms_assignment_submissions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_grades" ADD CONSTRAINT "lms_assignment_grades_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_grades" ADD CONSTRAINT "lms_assignment_grades_graded_by_employee_id_school_id_fkey" FOREIGN KEY ("graded_by_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_feedbacks" ADD CONSTRAINT "lms_assignment_feedbacks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_feedbacks" ADD CONSTRAINT "lms_assignment_feedbacks_submission_id_school_id_fkey" FOREIGN KEY ("submission_id", "school_id") REFERENCES "lms_assignment_submissions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_assignment_feedbacks" ADD CONSTRAINT "lms_assignment_feedbacks_file_asset_id_school_id_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_banks" ADD CONSTRAINT "lms_question_banks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_banks" ADD CONSTRAINT "lms_question_banks_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_banks" ADD CONSTRAINT "lms_question_banks_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_banks" ADD CONSTRAINT "lms_question_banks_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_questions" ADD CONSTRAINT "lms_questions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_questions" ADD CONSTRAINT "lms_questions_bank_id_school_id_fkey" FOREIGN KEY ("bank_id", "school_id") REFERENCES "lms_question_banks"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_questions" ADD CONSTRAINT "lms_questions_topic_id_school_id_fkey" FOREIGN KEY ("topic_id", "school_id") REFERENCES "lms_syllabus_topics"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_versions" ADD CONSTRAINT "lms_question_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_versions" ADD CONSTRAINT "lms_question_versions_question_id_school_id_fkey" FOREIGN KEY ("question_id", "school_id") REFERENCES "lms_questions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_versions" ADD CONSTRAINT "lms_question_versions_image_file_id_school_id_fkey" FOREIGN KEY ("image_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_options" ADD CONSTRAINT "lms_question_options_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_question_options" ADD CONSTRAINT "lms_question_options_question_version_id_school_id_fkey" FOREIGN KEY ("question_version_id", "school_id") REFERENCES "lms_question_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "lms_digital_classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_course_id_school_id_fkey" FOREIGN KEY ("course_id", "school_id") REFERENCES "lms_learning_courses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quizzes" ADD CONSTRAINT "lms_quizzes_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_versions" ADD CONSTRAINT "lms_quiz_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_versions" ADD CONSTRAINT "lms_quiz_versions_quiz_id_school_id_fkey" FOREIGN KEY ("quiz_id", "school_id") REFERENCES "lms_quizzes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_questions" ADD CONSTRAINT "lms_quiz_questions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_questions" ADD CONSTRAINT "lms_quiz_questions_quiz_version_id_school_id_fkey" FOREIGN KEY ("quiz_version_id", "school_id") REFERENCES "lms_quiz_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_questions" ADD CONSTRAINT "lms_quiz_questions_question_version_id_school_id_fkey" FOREIGN KEY ("question_version_id", "school_id") REFERENCES "lms_question_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempts" ADD CONSTRAINT "lms_quiz_attempts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempts" ADD CONSTRAINT "lms_quiz_attempts_quiz_id_school_id_fkey" FOREIGN KEY ("quiz_id", "school_id") REFERENCES "lms_quizzes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempts" ADD CONSTRAINT "lms_quiz_attempts_quiz_version_id_school_id_fkey" FOREIGN KEY ("quiz_version_id", "school_id") REFERENCES "lms_quiz_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempts" ADD CONSTRAINT "lms_quiz_attempts_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempts" ADD CONSTRAINT "lms_quiz_attempts_student_enrollment_id_school_id_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempt_questions" ADD CONSTRAINT "lms_quiz_attempt_questions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempt_questions" ADD CONSTRAINT "lms_quiz_attempt_questions_attempt_id_school_id_fkey" FOREIGN KEY ("attempt_id", "school_id") REFERENCES "lms_quiz_attempts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_attempt_questions" ADD CONSTRAINT "lms_quiz_attempt_questions_question_version_id_school_id_fkey" FOREIGN KEY ("question_version_id", "school_id") REFERENCES "lms_question_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_answers" ADD CONSTRAINT "lms_quiz_answers_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_answers" ADD CONSTRAINT "lms_quiz_answers_attempt_id_school_id_fkey" FOREIGN KEY ("attempt_id", "school_id") REFERENCES "lms_quiz_attempts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_answers" ADD CONSTRAINT "lms_quiz_answers_attempt_question_id_school_id_fkey" FOREIGN KEY ("attempt_question_id", "school_id") REFERENCES "lms_quiz_attempt_questions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_results" ADD CONSTRAINT "lms_quiz_results_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_results" ADD CONSTRAINT "lms_quiz_results_attempt_id_school_id_fkey" FOREIGN KEY ("attempt_id", "school_id") REFERENCES "lms_quiz_attempts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_quiz_results" ADD CONSTRAINT "lms_quiz_results_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_employee_id_school_id_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_academic_class_id_school_id_fkey" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_class_section_id_school_id_fkey" FOREIGN KEY ("class_section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_teaching_group_id_school_id_fkey" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_subject_id_school_id_fkey" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_teacher_lesson_plans" ADD CONSTRAINT "lms_teacher_lesson_plans_topic_id_school_id_fkey" FOREIGN KEY ("topic_id", "school_id") REFERENCES "lms_syllabus_topics"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_plan_activities" ADD CONSTRAINT "lms_lesson_plan_activities_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_lesson_plan_activities" ADD CONSTRAINT "lms_lesson_plan_activities_lesson_plan_id_school_id_fkey" FOREIGN KEY ("lesson_plan_id", "school_id") REFERENCES "lms_teacher_lesson_plans"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_progress" ADD CONSTRAINT "lms_syllabus_progress_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_progress" ADD CONSTRAINT "lms_syllabus_progress_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_syllabus_progress" ADD CONSTRAINT "lms_syllabus_progress_teacher_employee_id_school_id_fkey" FOREIGN KEY ("teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_student_lesson_progress" ADD CONSTRAINT "lms_student_lesson_progress_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_student_lesson_progress" ADD CONSTRAINT "lms_student_lesson_progress_lesson_id_school_id_fkey" FOREIGN KEY ("lesson_id", "school_id") REFERENCES "lms_digital_lessons"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_student_lesson_progress" ADD CONSTRAINT "lms_student_lesson_progress_lesson_revision_id_school_id_fkey" FOREIGN KEY ("lesson_revision_id", "school_id") REFERENCES "lms_lesson_revisions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_student_lesson_progress" ADD CONSTRAINT "lms_student_lesson_progress_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_student_lesson_progress" ADD CONSTRAINT "lms_student_lesson_progress_student_enrollment_id_school_i_fkey" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "lms_digital_classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_class_section_id_school_id_fkey" FOREIGN KEY ("class_section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_teaching_group_id_school_id_fkey" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_chapter_id_school_id_fkey" FOREIGN KEY ("chapter_id", "school_id") REFERENCES "lms_syllabus_chapters"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_learning_discussions" ADD CONSTRAINT "lms_learning_discussions_lesson_id_school_id_fkey" FOREIGN KEY ("lesson_id", "school_id") REFERENCES "lms_digital_lessons"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_discussion_messages" ADD CONSTRAINT "lms_discussion_messages_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_discussion_messages" ADD CONSTRAINT "lms_discussion_messages_discussion_id_school_id_fkey" FOREIGN KEY ("discussion_id", "school_id") REFERENCES "lms_learning_discussions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_discussion_moderation_events" ADD CONSTRAINT "lms_discussion_moderation_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_discussion_moderation_events" ADD CONSTRAINT "lms_discussion_moderation_events_discussion_id_school_id_fkey" FOREIGN KEY ("discussion_id", "school_id") REFERENCES "lms_learning_discussions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_discussion_moderation_events" ADD CONSTRAINT "lms_discussion_moderation_events_message_id_school_id_fkey" FOREIGN KEY ("message_id", "school_id") REFERENCES "lms_discussion_messages"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_calendar_entries" ADD CONSTRAINT "lms_calendar_entries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_calendar_entries" ADD CONSTRAINT "lms_calendar_entries_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_calendar_entries" ADD CONSTRAINT "lms_calendar_entries_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_calendar_entries" ADD CONSTRAINT "lms_calendar_entries_classroom_id_school_id_fkey" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "lms_digital_classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_export_jobs" ADD CONSTRAINT "lms_export_jobs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lms_export_jobs" ADD CONSTRAINT "lms_export_jobs_output_file_id_school_id_fkey" FOREIGN KEY ("output_file_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 5. Historical submission, grade, quiz attempt, and moderation log preservation
CREATE OR REPLACE FUNCTION "prevent_lms_historical_delete"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Historical LMS records in table % cannot be hard-deleted; use archived/superseded status instead.', TG_TABLE_NAME;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  ht TEXT;
BEGIN
  FOREACH ht IN ARRAY ARRAY[
    'lms_assignment_submissions',
    'lms_submission_revisions',
    'lms_assignment_grades',
    'lms_quiz_attempts',
    'lms_quiz_answers',
    'lms_quiz_results',
    'lms_discussion_moderation_events'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS "trg_preserve_%s" ON %I', ht, ht);
    EXECUTE format('CREATE TRIGGER "trg_preserve_%s" BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION "prevent_lms_historical_delete"()', ht, ht);
  END LOOP;
END $$;

-- 6. Enforce ENABLE + FORCE ROW LEVEL SECURITY across all Phase 23 LMS tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'lms_digital_classrooms',
    'lms_learning_courses',
    'lms_course_enrollments',
    'lms_syllabuses',
    'lms_syllabus_versions',
    'lms_syllabus_chapters',
    'lms_syllabus_topics',
    'lms_digital_lessons',
    'lms_lesson_revisions',
    'lms_lesson_resources',
    'lms_learning_materials',
    'lms_content_publications',
    'lms_grading_rubrics',
    'lms_rubric_criteria',
    'lms_assignments',
    'lms_assignment_versions',
    'lms_assignment_audiences',
    'lms_assignment_attachments',
    'lms_assignment_submissions',
    'lms_submission_revisions',
    'lms_submission_attachments',
    'lms_assignment_grades',
    'lms_assignment_feedbacks',
    'lms_question_banks',
    'lms_questions',
    'lms_question_versions',
    'lms_question_options',
    'lms_quizzes',
    'lms_quiz_versions',
    'lms_quiz_questions',
    'lms_quiz_attempts',
    'lms_quiz_attempt_questions',
    'lms_quiz_answers',
    'lms_quiz_results',
    'lms_teacher_lesson_plans',
    'lms_lesson_plan_activities',
    'lms_syllabus_progress',
    'lms_student_lesson_progress',
    'lms_learning_discussions',
    'lms_discussion_messages',
    'lms_discussion_moderation_events',
    'lms_calendar_entries',
    'lms_export_jobs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', t, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "lms_digital_classrooms",
  "lms_learning_courses",
  "lms_course_enrollments",
  "lms_syllabuses",
  "lms_syllabus_versions",
  "lms_syllabus_chapters",
  "lms_syllabus_topics",
  "lms_digital_lessons",
  "lms_lesson_revisions",
  "lms_lesson_resources",
  "lms_learning_materials",
  "lms_content_publications",
  "lms_grading_rubrics",
  "lms_rubric_criteria",
  "lms_assignments",
  "lms_assignment_versions",
  "lms_assignment_audiences",
  "lms_assignment_attachments",
  "lms_assignment_submissions",
  "lms_submission_revisions",
  "lms_submission_attachments",
  "lms_assignment_grades",
  "lms_assignment_feedbacks",
  "lms_question_banks",
  "lms_questions",
  "lms_question_versions",
  "lms_question_options",
  "lms_quizzes",
  "lms_quiz_versions",
  "lms_quiz_questions",
  "lms_quiz_attempts",
  "lms_quiz_attempt_questions",
  "lms_quiz_answers",
  "lms_quiz_results",
  "lms_teacher_lesson_plans",
  "lms_lesson_plan_activities",
  "lms_syllabus_progress",
  "lms_student_lesson_progress",
  "lms_learning_discussions",
  "lms_discussion_messages",
  "lms_discussion_moderation_events",
  "lms_calendar_entries",
  "lms_export_jobs"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "lms_digital_classrooms",
  "lms_learning_courses",
  "lms_course_enrollments",
  "lms_syllabuses",
  "lms_syllabus_versions",
  "lms_syllabus_chapters",
  "lms_syllabus_topics",
  "lms_digital_lessons",
  "lms_lesson_revisions",
  "lms_lesson_resources",
  "lms_learning_materials",
  "lms_content_publications",
  "lms_grading_rubrics",
  "lms_rubric_criteria",
  "lms_assignments",
  "lms_assignment_versions",
  "lms_assignment_audiences",
  "lms_assignment_attachments",
  "lms_assignment_submissions",
  "lms_submission_revisions",
  "lms_submission_attachments",
  "lms_assignment_grades",
  "lms_assignment_feedbacks",
  "lms_question_banks",
  "lms_questions",
  "lms_question_versions",
  "lms_question_options",
  "lms_quizzes",
  "lms_quiz_versions",
  "lms_quiz_questions",
  "lms_quiz_attempts",
  "lms_quiz_attempt_questions",
  "lms_quiz_answers",
  "lms_quiz_results",
  "lms_teacher_lesson_plans",
  "lms_lesson_plan_activities",
  "lms_syllabus_progress",
  "lms_student_lesson_progress",
  "lms_learning_discussions",
  "lms_discussion_messages",
  "lms_discussion_moderation_events",
  "lms_calendar_entries",
  "lms_export_jobs"
TO arclivo_backup;

-- 7. Register & Activate Phase 23 Homework, Study Materials, and LMS Permissions
UPDATE "permissions" SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "module" IN ('homework', 'study_materials', 'school.lms');

INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at") VALUES
  (gen_random_uuid(), 'school.lms.view', 'View LMS Workspaces', 'Allows viewing authorized digital classrooms, courses, lessons, and calendars.', 'school.lms', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'CLASS'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'OWN'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.classrooms.manage', 'Manage Digital Classrooms', 'Allows creating and syncing digital classrooms with academic teaching groups.', 'school.lms', 'classrooms.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.courses.create', 'Create Learning Courses', 'Allows creating structured digital learning courses.', 'school.lms', 'courses.create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.courses.edit', 'Edit Learning Courses', 'Allows editing draft courses and syllabus outlines.', 'school.lms', 'courses.edit', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.courses.publish', 'Publish Learning Courses', 'Allows publishing, scheduling, or archiving digital courses.', 'school.lms', 'courses.publish', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.lessons.create', 'Create Digital Lessons', 'Allows authoring structured lessons and multimedia blocks.', 'school.lms', 'lessons.create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.lessons.publish', 'Publish Digital Lessons', 'Allows publishing approved digital lesson versions.', 'school.lms', 'lessons.publish', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.materials.manage', 'Manage Learning Materials', 'Allows uploading and managing private notes, worksheets, videos, and audio.', 'school.lms', 'materials.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.lesson_plans.manage', 'Manage Lesson Plans', 'Allows drafting, submitting, and recording syllabus completion updates.', 'school.lms', 'lesson_plans.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.lesson_plans.approve', 'Approve Lesson Plans', 'Allows reviewing and approving teacher lesson plans.', 'school.lms', 'lesson_plans.approve', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.homework.create', 'Create Homework', 'Allows creating class and section homework items.', 'school.lms', 'homework.create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.homework.publish', 'Publish Homework', 'Allows publishing homework notices to eligible students and parents.', 'school.lms', 'homework.publish', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.assignments.create', 'Create Digital Assignments', 'Allows authoring rubric-backed assignments and projects.', 'school.lms', 'assignments.create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.assignments.submit', 'Submit Assignments', 'Allows authorized students to save drafts and submit assignment responses.', 'school.lms', 'assignments.submit', ARRAY['OWN'::"AuthorizationScope",'SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.assignments.review', 'Review Assignment Submissions', 'Allows viewing student submissions and returning work for correction.', 'school.lms', 'assignments.review', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.assignments.grade', 'Grade Assignment Submissions', 'Allows entering rubric marks, grades, and posting to unlocked assessments.', 'school.lms', 'assignments.grade', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.assignments.publish_feedback', 'Publish Assignment Feedback', 'Allows releasing reviewed assignment grades and feedback to students and guardians.', 'school.lms', 'assignments.publish_feedback', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.questions.manage', 'Manage Question Bank', 'Allows authoring versioned question bank entries.', 'school.lms', 'questions.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.questions.view_answers', 'View Question Answer Keys', 'Privileged server-checked right to inspect correct answer keys.', 'school.lms', 'questions.view_answers', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.quizzes.create', 'Create Online Quizzes', 'Allows composing quizzes from versioned question banks.', 'school.lms', 'quizzes.create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.quizzes.publish', 'Publish Online Quizzes', 'Allows activating timed or practice quizzes for eligible students.', 'school.lms', 'quizzes.publish', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.quizzes.attempt', 'Attempt Online Quizzes', 'Allows authorized students to start, autosave, and submit quiz attempts.', 'school.lms', 'quizzes.attempt', ARRAY['OWN'::"AuthorizationScope",'SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.quizzes.review', 'Review Subjective Quiz Answers', 'Allows teachers to grade subjective quiz items and publish quiz feedback.', 'school.lms', 'quizzes.review', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.discussions.participate', 'Participate in Classroom Discussions', 'Allows students and teachers to post course questions and replies.', 'school.lms', 'discussions.participate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'OWN'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.discussions.moderate', 'Moderate Classroom Discussions', 'Allows hiding/removing unsafe messages and locking discussion threads.', 'school.lms', 'discussions.moderate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.progress.view', 'View Learning Progress & Analytics', 'Allows viewing syllabus completion and student mastery progress.', 'school.lms', 'progress.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'CLASS'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'OWN'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.reports.view', 'View LMS Reports', 'Allows viewing LMS completion, pending grading, and engagement reports.', 'school.lms', 'reports.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.lms.reports.export', 'Export LMS Reports', 'Allows exporting CSV/XLSX/PDF LMS engagement and completion reports.', 'school.lms', 'reports.export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'ACADEMIC_COORDINATOR')
  AND p."module" IN ('homework', 'study_materials', 'school.lms')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['ASSIGNED'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('TEACHER', 'CLASS_TEACHER')
  AND p."key" IN (
    'homework.view','homework.create','homework.update','homework.review',
    'study_materials.view','study_materials.create','study_materials.update','study_materials.publish',
    'school.lms.view','school.lms.courses.create','school.lms.courses.edit','school.lms.courses.publish',
    'school.lms.lessons.create','school.lms.lessons.publish','school.lms.materials.manage',
    'school.lms.lesson_plans.manage','school.lms.homework.create','school.lms.homework.publish',
    'school.lms.assignments.create','school.lms.assignments.review','school.lms.assignments.grade','school.lms.assignments.publish_feedback',
    'school.lms.questions.manage','school.lms.questions.view_answers','school.lms.quizzes.create','school.lms.quizzes.publish','school.lms.quizzes.review',
    'school.lms.discussions.participate','school.lms.discussions.moderate','school.lms.progress.view','school.lms.reports.view'
  )
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
