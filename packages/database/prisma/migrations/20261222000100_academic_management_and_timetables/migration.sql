-- Phase 19: Enterprise Academic Management, Classes, Subjects & Automatic Timetable System
-- Additive PostgreSQL migration reusing Phase 03/07/17/18 tenant, branch, session, student, employee & storage tables.

ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'ACADEMICS';

-- 1. Phase 19 Enums
CREATE TYPE "SubjectCategory" AS ENUM (
  'CORE',
  'ELECTIVE',
  'OPTIONAL',
  'PRACTICAL',
  'LANGUAGE',
  'CO_CURRICULAR',
  'ACTIVITY'
);

CREATE TYPE "ClassroomType" AS ENUM (
  'STANDARD_CLASSROOM',
  'SCIENCE_LAB',
  'COMPUTER_LAB',
  'LIBRARY',
  'MUSIC_ROOM',
  'ART_ROOM',
  'AUDITORIUM',
  'SPORTS_FACILITY',
  'EXAMINATION_HALL',
  'OTHER'
);

CREATE TYPE "PeriodSlotType" AS ENUM (
  'TEACHING',
  'ASSEMBLY',
  'SHORT_BREAK',
  'LUNCH',
  'ACTIVITY',
  'LIBRARY',
  'SPORTS',
  'OTHER'
);

CREATE TYPE "AcademicCalendarScope" AS ENUM (
  'INTERNAL',
  'PUBLIC_MIRROR'
);

CREATE TYPE "AcademicCalendarCategory" AS ENUM (
  'HOLIDAY',
  'SPECIAL_WORKING_DAY',
  'PTM',
  'EXAM_WINDOW',
  'ACTIVITY',
  'STAFF_MEETING',
  'VACATION',
  'OTHER'
);

CREATE TYPE "TimetableLifecycleStatus" AS ENUM (
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'SUPERSEDED',
  'ARCHIVED'
);

CREATE TYPE "TimetableGenerationStatus" AS ENUM (
  'QUEUED',
  'VALIDATING_INPUT',
  'GENERATING',
  'VALIDATING_RESULT',
  'COMPLETED',
  'PARTIAL',
  'INFEASIBLE',
  'TIMED_OUT',
  'FAILED',
  'CANCELLED'
);

CREATE TYPE "TimetableConflictSeverity" AS ENUM (
  'HARD',
  'SOFT'
);

CREATE TYPE "TimetableConflictCategory" AS ENUM (
  'TEACHER_OVERLAP',
  'STUDENT_GROUP_OVERLAP',
  'ROOM_OVERLAP',
  'TEACHER_UNAVAILABLE',
  'ROOM_UNAVAILABLE',
  'INVALID_PERIOD',
  'ROOM_CAPACITY_EXCEEDED',
  'INVALID_ROOM_TYPE',
  'WORKLOAD_EXCEEDED',
  'MISSING_REQUIRED_PERIODS',
  'INVALID_SUBJECT_ASSIGNMENT',
  'CROSS_BRANCH_TRAVEL_CONFLICT',
  'LOCKED_ENTRY_CONFLICT'
);

CREATE TYPE "TimetableOverrideStatus" AS ENUM (
  'ACTIVE',
  'CANCELLED',
  'COMPLETED'
);

CREATE TYPE "RoomAllocationPolicy" AS ENUM (
  'FIXED_HOMEROOM',
  'SHARED_CLASSROOM',
  'SPECIALIZED_LAB',
  'COMBINED_GROUP'
);

-- 2. Grade Levels, Streams, Classes, Classrooms & Sections
CREATE TABLE "grade_levels" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "stage" VARCHAR(32) NOT NULL DEFAULT 'CUSTOM',
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "default_capacity" INTEGER NOT NULL DEFAULT 40,
  "next_grade_level_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),

  CONSTRAINT "grade_levels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grade_levels_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "grade_levels_school_code_unique" UNIQUE ("school_id", "code"),
  CONSTRAINT "grade_levels_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "grade_levels_next_fk" FOREIGN KEY ("next_grade_level_id", "school_id") REFERENCES "grade_levels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "academic_streams" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "description" VARCHAR(400),
  "eligible_grade_codes" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "academic_streams_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_streams_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "academic_streams_school_code_unique" UNIQUE ("school_id", "code"),
  CONSTRAINT "academic_streams_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "classrooms" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "building" VARCHAR(100),
  "floor" VARCHAR(40),
  "capacity" INTEGER NOT NULL DEFAULT 40,
  "room_type" "ClassroomType" NOT NULL DEFAULT 'STANDARD_CLASSROOM',
  "facilities" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_shared" BOOLEAN NOT NULL DEFAULT true,
  "availability_schedule" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "classrooms_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "classrooms_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "classrooms_branch_code_unique" UNIQUE ("school_id", "branch_id", "code"),
  CONSTRAINT "classrooms_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "classrooms_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "school_shifts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_time" VARCHAR(8) NOT NULL,
  "end_time" VARCHAR(8) NOT NULL,
  "start_minute" INTEGER NOT NULL,
  "end_minute" INTEGER NOT NULL,
  "applicable_grade_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "school_shifts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_shifts_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "school_shifts_branch_code_unique" UNIQUE ("school_id", "branch_id", "code"),
  CONSTRAINT "school_shifts_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_shifts_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "working_day_configs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "weekday" INTEGER NOT NULL,
  "is_working_day" BOOLEAN NOT NULL DEFAULT true,
  "alternate_rule" VARCHAR(24) NOT NULL DEFAULT 'EVERY',
  "custom_dates" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "notes" VARCHAR(300),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "working_day_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "working_day_configs_unique" UNIQUE ("school_id", "branch_id", "academic_session_id", "weekday"),
  CONSTRAINT "working_day_configs_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "working_day_configs_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "working_day_configs_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "period_templates" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "shift_id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "applicable_days" JSONB NOT NULL DEFAULT '[1,2,3,4,5]'::jsonb,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "period_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "period_templates_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "period_templates_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "period_templates_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "period_templates_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "period_templates_shift_fk" FOREIGN KEY ("shift_id", "school_id") REFERENCES "school_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "period_slots" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "template_id" UUID NOT NULL,
  "period_order" INTEGER NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "label" VARCHAR(80) NOT NULL,
  "start_time" VARCHAR(8) NOT NULL,
  "end_time" VARCHAR(8) NOT NULL,
  "start_minute" INTEGER NOT NULL,
  "end_minute" INTEGER NOT NULL,
  "duration_minutes" INTEGER NOT NULL,
  "slot_type" "PeriodSlotType" NOT NULL DEFAULT 'TEACHING',
  "is_schedulable_teaching" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "period_slots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "period_slots_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "period_slots_order_unique" UNIQUE ("school_id", "template_id", "period_order"),
  CONSTRAINT "period_slots_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "period_slots_template_fk" FOREIGN KEY ("template_id", "school_id") REFERENCES "period_templates"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "academic_classes" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "grade_level_id" UUID NOT NULL,
  "stream_id" UUID,
  "shift_id" UUID,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "max_capacity" INTEGER NOT NULL DEFAULT 120,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "notes" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),

  CONSTRAINT "academic_classes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_classes_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "academic_classes_session_code_unique" UNIQUE ("school_id", "branch_id", "academic_session_id", "code"),
  CONSTRAINT "academic_classes_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_classes_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_classes_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_classes_grade_fk" FOREIGN KEY ("grade_level_id", "school_id") REFERENCES "grade_levels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_classes_stream_fk" FOREIGN KEY ("stream_id", "school_id") REFERENCES "academic_streams"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_classes_shift_fk" FOREIGN KEY ("shift_id", "school_id") REFERENCES "school_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "class_sections" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "academic_class_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "max_capacity" INTEGER NOT NULL DEFAULT 40,
  "homeroom_classroom_id" UUID,
  "shift_id" UUID,
  "class_teacher_employee_id" UUID,
  "assistant_class_teacher_employee_id" UUID,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),

  CONSTRAINT "class_sections_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "class_sections_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "class_sections_class_code_unique" UNIQUE ("school_id", "academic_class_id", "code"),
  CONSTRAINT "class_sections_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_class_fk" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_room_fk" FOREIGN KEY ("homeroom_classroom_id", "school_id") REFERENCES "classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_shift_fk" FOREIGN KEY ("shift_id", "school_id") REFERENCES "school_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_ct_fk" FOREIGN KEY ("class_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_sections_act_fk" FOREIGN KEY ("assistant_class_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 3. Subjects, Subject Groups & Curriculums
CREATE TABLE "subjects" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "short_name" VARCHAR(24) NOT NULL,
  "description" VARCHAR(400),
  "category" "SubjectCategory" NOT NULL DEFAULT 'CORE',
  "color_hex" VARCHAR(16) NOT NULL DEFAULT '#4F46E5',
  "has_theory" BOOLEAN NOT NULL DEFAULT true,
  "has_practical" BOOLEAN NOT NULL DEFAULT false,
  "required_room_type" "ClassroomType",
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),

  CONSTRAINT "subjects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subjects_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "subjects_school_code_unique" UNIQUE ("school_id", "code"),
  CONSTRAINT "subjects_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "subject_groups" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(400),
  "category" "SubjectCategory" NOT NULL DEFAULT 'ELECTIVE',
  "min_selections" INTEGER NOT NULL DEFAULT 1,
  "max_selections" INTEGER NOT NULL DEFAULT 1,
  "eligible_grade_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "eligible_stream_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "subject_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "incompatible_pairs" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "subject_groups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subject_groups_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "subject_groups_school_code_unique" UNIQUE ("school_id", "code"),
  CONSTRAINT "subject_groups_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "curriculums" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID NOT NULL,
  "grade_level_id" UUID NOT NULL,
  "academic_class_id" UUID,
  "stream_id" UUID,
  "title" VARCHAR(160) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "copied_from_curriculum_id" UUID,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "curriculums_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculums_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "curriculums_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculums_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculums_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculums_grade_fk" FOREIGN KEY ("grade_level_id", "school_id") REFERENCES "grade_levels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculums_class_fk" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculums_stream_fk" FOREIGN KEY ("stream_id", "school_id") REFERENCES "academic_streams"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculums_copied_fk" FOREIGN KEY ("copied_from_curriculum_id", "school_id") REFERENCES "curriculums"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "curriculum_subjects" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "curriculum_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "subject_group_id" UUID,
  "is_compulsory" BOOLEAN NOT NULL DEFAULT true,
  "theory_periods_per_week" INTEGER NOT NULL DEFAULT 0,
  "practical_periods_per_week" INTEGER NOT NULL DEFAULT 0,
  "consecutive_practical_periods" INTEGER NOT NULL DEFAULT 1,
  "max_per_day" INTEGER NOT NULL DEFAULT 2,
  "required_room_type" "ClassroomType",
  "allow_split_sections" BOOLEAN NOT NULL DEFAULT false,
  "scheduling_priority" INTEGER NOT NULL DEFAULT 50,
  "preferred_period_range" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "curriculum_subjects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculum_subjects_unique" UNIQUE ("school_id", "curriculum_id", "subject_id"),
  CONSTRAINT "curriculum_subjects_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculum_subjects_curriculum_fk" FOREIGN KEY ("curriculum_id", "school_id") REFERENCES "curriculums"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "curriculum_subjects_subject_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "curriculum_subjects_group_fk" FOREIGN KEY ("subject_group_id", "school_id") REFERENCES "subject_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 4. Teaching Groups, Student Subject Enrollments & Teacher Assignments
CREATE TABLE "teaching_groups" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "academic_class_id" UUID,
  "subject_id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "max_capacity" INTEGER NOT NULL DEFAULT 45,
  "section_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teaching_groups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teaching_groups_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "teaching_groups_code_unique" UNIQUE ("school_id", "academic_session_id", "branch_id", "code"),
  CONSTRAINT "teaching_groups_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teaching_groups_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teaching_groups_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teaching_groups_class_fk" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teaching_groups_subject_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "teaching_group_members" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "teaching_group_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "student_enrollment_id" UUID NOT NULL,
  "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teaching_group_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teaching_group_members_unique" UNIQUE ("school_id", "teaching_group_id", "student_id"),
  CONSTRAINT "teaching_group_members_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teaching_group_members_group_fk" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "teaching_group_members_student_fk" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teaching_group_members_enrollment_fk" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_subject_enrollments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "student_enrollment_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "subject_group_id" UUID,
  "teaching_group_id" UUID,
  "stream_id" UUID,
  "enrollment_role" VARCHAR(24) NOT NULL DEFAULT 'COMPULSORY',
  "approval_status" VARCHAR(24) NOT NULL DEFAULT 'APPROVED',
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "approved_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_subject_enrollments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_subject_enrollments_unique" UNIQUE ("school_id", "academic_session_id", "student_id", "subject_id"),
  CONSTRAINT "student_subject_enrollments_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_student_fk" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_enrollment_fk" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_subject_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_group_fk" FOREIGN KEY ("subject_group_id", "school_id") REFERENCES "subject_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_tg_fk" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_subject_enrollments_stream_fk" FOREIGN KEY ("stream_id", "school_id") REFERENCES "academic_streams"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "teacher_subject_qualifications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "eligible_grade_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "branch_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "practical_qualified" BOOLEAN NOT NULL DEFAULT false,
  "preferred_max_weekly_periods" INTEGER NOT NULL DEFAULT 24,
  "contractual_max_weekly_periods" INTEGER NOT NULL DEFAULT 30,
  "max_daily_periods" INTEGER NOT NULL DEFAULT 6,
  "max_consecutive_periods" INTEGER NOT NULL DEFAULT 3,
  "min_branch_travel_minutes" INTEGER NOT NULL DEFAULT 30,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teacher_subject_qualifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_subject_qualifications_unique" UNIQUE ("school_id", "employee_id", "subject_id"),
  CONSTRAINT "teacher_subject_qualifications_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_subject_qualifications_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_subject_qualifications_subj_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "teacher_academic_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "academic_class_id" UUID NOT NULL,
  "section_id" UUID,
  "teaching_group_id" UUID,
  "subject_id" UUID NOT NULL,
  "assignment_role" VARCHAR(32) NOT NULL DEFAULT 'PRIMARY_TEACHER',
  "required_weekly_periods" INTEGER NOT NULL DEFAULT 4,
  "consecutive_periods_required" INTEGER NOT NULL DEFAULT 1,
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "legacy_teacher_class_assignment_id" UUID,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teacher_academic_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_academic_assignments_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "teacher_academic_assignments_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_class_fk" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_section_fk" FOREIGN KEY ("section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_tg_fk" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_academic_assignments_subj_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "class_teacher_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "section_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "role" VARCHAR(24) NOT NULL DEFAULT 'PRIMARY',
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "approved_by_user_id" UUID,
  "reason" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "class_teacher_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "class_teacher_assignments_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "class_teacher_assignments_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_teacher_assignments_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_teacher_assignments_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_teacher_assignments_section_fk" FOREIGN KEY ("section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "class_teacher_assignments_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "teacher_availabilities" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "weekday" INTEGER NOT NULL,
  "start_time" VARCHAR(8) NOT NULL,
  "end_time" VARCHAR(8) NOT NULL,
  "start_minute" INTEGER NOT NULL,
  "end_minute" INTEGER NOT NULL,
  "availability_type" VARCHAR(24) NOT NULL DEFAULT 'UNAVAILABLE',
  "is_hard_constraint" BOOLEAN NOT NULL DEFAULT true,
  "effective_from" DATE,
  "effective_to" DATE,
  "notes" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teacher_availabilities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_availabilities_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "teacher_availabilities_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_availabilities_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_availabilities_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "teacher_availabilities_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 5. Internal Academic Calendar & Holidays
CREATE TABLE "academic_holidays" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "holiday_type" VARCHAR(32) NOT NULL DEFAULT 'SCHOOL_VACATION',
  "is_working_override" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(500),
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "academic_holidays_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_holidays_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_holidays_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_holidays_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "academic_calendar_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID NOT NULL,
  "title" VARCHAR(180) NOT NULL,
  "description" TEXT,
  "category" "AcademicCalendarCategory" NOT NULL DEFAULT 'ACTIVITY',
  "visibility" "AcademicCalendarScope" NOT NULL DEFAULT 'INTERNAL',
  "start_at" TIMESTAMPTZ(3) NOT NULL,
  "end_at" TIMESTAMPTZ(3) NOT NULL,
  "is_all_day" BOOLEAN NOT NULL DEFAULT false,
  "target_grade_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "target_section_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "linked_cms_event_id" UUID,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "academic_calendar_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_calendar_items_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_calendar_items_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_calendar_items_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 6. Timetables, Immutable Versions, Entries, Solver Jobs, Conflicts, Publications, Overrides & Substitutes
CREATE TABLE "timetables" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "shift_id" UUID,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "description" VARCHAR(500),
  "effective_from" DATE NOT NULL,
  "effective_to" DATE NOT NULL,
  "lifecycle_status" "TimetableLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
  "current_draft_version_id" UUID,
  "published_version_id" UUID,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),

  CONSTRAINT "timetables_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetables_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "timetables_school_code_unique" UNIQUE ("school_id", "code"),
  CONSTRAINT "timetables_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetables_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetables_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetables_shift_fk" FOREIGN KEY ("shift_id", "school_id") REFERENCES "school_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "timetable_versions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "timetable_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "lock_version" INTEGER NOT NULL DEFAULT 1,
  "status" "TimetableLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
  "source_type" VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
  "generation_job_id" UUID,
  "hard_conflict_count" INTEGER NOT NULL DEFAULT 0,
  "soft_conflict_count" INTEGER NOT NULL DEFAULT 0,
  "soft_score" INTEGER NOT NULL DEFAULT 0,
  "summary_notes" VARCHAR(500),
  "submitted_by_user_id" UUID,
  "submitted_at" TIMESTAMPTZ(3),
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "published_by_user_id" UUID,
  "published_at" TIMESTAMPTZ(3),
  "is_immutable" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "timetable_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetable_versions_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "timetable_versions_num_unique" UNIQUE ("school_id", "timetable_id", "version_number"),
  CONSTRAINT "timetable_versions_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_versions_timetable_fk" FOREIGN KEY ("timetable_id", "school_id") REFERENCES "timetables"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "timetable_entries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "timetable_id" UUID NOT NULL,
  "version_id" UUID NOT NULL,
  "shift_id" UUID NOT NULL,
  "period_template_id" UUID NOT NULL,
  "period_slot_id" UUID NOT NULL,
  "weekday" INTEGER NOT NULL,
  "start_time" VARCHAR(8) NOT NULL,
  "end_time" VARCHAR(8) NOT NULL,
  "start_minute" INTEGER NOT NULL,
  "end_minute" INTEGER NOT NULL,
  "academic_class_id" UUID NOT NULL,
  "section_id" UUID,
  "teaching_group_id" UUID,
  "subject_id" UUID NOT NULL,
  "primary_teacher_employee_id" UUID NOT NULL,
  "co_teacher_employee_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "classroom_id" UUID,
  "room_policy" "RoomAllocationPolicy" NOT NULL DEFAULT 'FIXED_HOMEROOM',
  "activity_type" VARCHAR(32) NOT NULL DEFAULT 'THEORY',
  "effective_from" DATE NOT NULL,
  "effective_to" DATE NOT NULL,
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "notes" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetable_entries_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "timetable_entries_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_tt_fk" FOREIGN KEY ("timetable_id", "school_id") REFERENCES "timetables"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_ver_fk" FOREIGN KEY ("version_id", "school_id") REFERENCES "timetable_versions"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_shift_fk" FOREIGN KEY ("shift_id", "school_id") REFERENCES "school_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_tmpl_fk" FOREIGN KEY ("period_template_id", "school_id") REFERENCES "period_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_slot_fk" FOREIGN KEY ("period_slot_id", "school_id") REFERENCES "period_slots"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_class_fk" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_section_fk" FOREIGN KEY ("section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_tg_fk" FOREIGN KEY ("teaching_group_id", "school_id") REFERENCES "teaching_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_subject_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_teacher_fk" FOREIGN KEY ("primary_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_entries_room_fk" FOREIGN KEY ("classroom_id", "school_id") REFERENCES "classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "timetable_generation_jobs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "timetable_id" UUID NOT NULL,
  "target_version_id" UUID,
  "bullmq_job_id" VARCHAR(120),
  "status" "TimetableGenerationStatus" NOT NULL DEFAULT 'QUEUED',
  "seed" INTEGER NOT NULL DEFAULT 1,
  "max_duration_ms" INTEGER NOT NULL DEFAULT 10000,
  "max_iterations" INTEGER NOT NULL DEFAULT 50000,
  "constraint_config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "progress_percent" INTEGER NOT NULL DEFAULT 0,
  "total_slots_required" INTEGER NOT NULL DEFAULT 0,
  "scheduled_slots_count" INTEGER NOT NULL DEFAULT 0,
  "hard_conflict_count" INTEGER NOT NULL DEFAULT 0,
  "soft_score" INTEGER NOT NULL DEFAULT 0,
  "diagnostics" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "cancellation_requested" BOOLEAN NOT NULL DEFAULT false,
  "requested_by_user_id" UUID,
  "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "timetable_generation_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetable_generation_jobs_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "timetable_generation_jobs_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_generation_jobs_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_generation_jobs_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_generation_jobs_tt_fk" FOREIGN KEY ("timetable_id", "school_id") REFERENCES "timetables"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "timetable_conflicts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "timetable_id" UUID NOT NULL,
  "version_id" UUID NOT NULL,
  "entry_id" UUID,
  "conflicting_entry_id" UUID,
  "severity" "TimetableConflictSeverity" NOT NULL,
  "category" "TimetableConflictCategory" NOT NULL,
  "message" VARCHAR(400) NOT NULL,
  "remediation_hint" VARCHAR(400),
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "is_resolved" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "timetable_conflicts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetable_conflicts_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_conflicts_tt_fk" FOREIGN KEY ("timetable_id", "school_id") REFERENCES "timetables"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "timetable_conflicts_ver_fk" FOREIGN KEY ("version_id", "school_id") REFERENCES "timetable_versions"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "timetable_publications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "timetable_id" UUID NOT NULL,
  "version_id" UUID NOT NULL,
  "effective_from" DATE NOT NULL,
  "effective_to" DATE NOT NULL,
  "published_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID NOT NULL,
  "pdf_file_asset_id" UUID,
  "snapshot_hash" VARCHAR(128) NOT NULL,
  "notes" VARCHAR(400),
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "superseded_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "timetable_publications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetable_publications_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "timetable_publications_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_publications_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_publications_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_publications_tt_fk" FOREIGN KEY ("timetable_id", "school_id") REFERENCES "timetables"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_publications_ver_fk" FOREIGN KEY ("version_id", "school_id") REFERENCES "timetable_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "timetable_overrides" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "timetable_id" UUID NOT NULL,
  "version_id" UUID NOT NULL,
  "base_entry_id" UUID NOT NULL,
  "override_date" DATE NOT NULL,
  "override_type" VARCHAR(32) NOT NULL,
  "new_start_time" VARCHAR(8),
  "new_end_time" VARCHAR(8),
  "new_start_minute" INTEGER,
  "new_end_minute" INTEGER,
  "new_classroom_id" UUID,
  "substitute_teacher_employee_id" UUID,
  "reason" VARCHAR(300) NOT NULL,
  "status" "TimetableOverrideStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_by_user_id" UUID,
  "approved_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "timetable_overrides_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetable_overrides_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "timetable_overrides_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_tt_fk" FOREIGN KEY ("timetable_id", "school_id") REFERENCES "timetables"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_ver_fk" FOREIGN KEY ("version_id", "school_id") REFERENCES "timetable_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_entry_fk" FOREIGN KEY ("base_entry_id", "school_id") REFERENCES "timetable_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_room_fk" FOREIGN KEY ("new_classroom_id", "school_id") REFERENCES "classrooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetable_overrides_sub_fk" FOREIGN KEY ("substitute_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "substitute_teacher_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "override_id" UUID NOT NULL,
  "base_entry_id" UUID NOT NULL,
  "substitute_date" DATE NOT NULL,
  "absent_teacher_employee_id" UUID NOT NULL,
  "substitute_teacher_employee_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "section_id" UUID,
  "classroom_id" UUID,
  "start_time" VARCHAR(8) NOT NULL,
  "end_time" VARCHAR(8) NOT NULL,
  "start_minute" INTEGER NOT NULL,
  "end_minute" INTEGER NOT NULL,
  "recommendation_score" INTEGER NOT NULL DEFAULT 0,
  "unavailability_reason" VARCHAR(300) NOT NULL,
  "assigned_by_user_id" UUID,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ASSIGNED',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "substitute_teacher_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "substitute_teacher_assignments_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "substitute_teacher_assignments_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_override_fk" FOREIGN KEY ("override_id", "school_id") REFERENCES "timetable_overrides"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_entry_fk" FOREIGN KEY ("base_entry_id", "school_id") REFERENCES "timetable_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_absent_fk" FOREIGN KEY ("absent_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_sub_fk" FOREIGN KEY ("substitute_teacher_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "substitute_teacher_assignments_subj_fk" FOREIGN KEY ("subject_id", "school_id") REFERENCES "subjects"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 7. Bulk Import Batches & Rows
CREATE TABLE "academic_import_batches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID,
  "entity_scope" VARCHAR(40) NOT NULL,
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

  CONSTRAINT "academic_import_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_import_batches_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "academic_import_batches_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "academic_import_rows" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "batch_id" UUID NOT NULL,
  "row_number" INTEGER NOT NULL,
  "raw_payload" JSONB NOT NULL,
  "normalized_payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "validation_errors" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "row_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "created_entity_id" UUID,
  "error_message" VARCHAR(400),

  CONSTRAINT "academic_import_rows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_import_rows_unique" UNIQUE ("school_id", "batch_id", "row_number"),
  CONSTRAINT "academic_import_rows_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "academic_import_rows_batch_fk" FOREIGN KEY ("batch_id", "school_id") REFERENCES "academic_import_batches"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 8. Performance Indexes & Partial Uniqueness
CREATE UNIQUE INDEX "curriculums_scope_null_stream_unique"
  ON "curriculums" ("school_id", "academic_session_id", COALESCE("branch_id", '00000000-0000-0000-0000-000000000000'::uuid), "grade_level_id", COALESCE("stream_id", '00000000-0000-0000-0000-000000000000'::uuid));

CREATE INDEX "academic_classes_lookup_idx" ON "academic_classes" ("school_id", "academic_session_id", "branch_id", "status");
CREATE INDEX "class_sections_lookup_idx" ON "class_sections" ("school_id", "academic_session_id", "branch_id", "academic_class_id", "status");
CREATE INDEX "teacher_assignments_lookup_idx" ON "teacher_academic_assignments" ("school_id", "academic_session_id", "branch_id", "employee_id", "status");
CREATE INDEX "timetable_entries_teacher_idx" ON "timetable_entries" ("school_id", "version_id", "primary_teacher_employee_id", "weekday", "start_minute", "end_minute");
CREATE INDEX "timetable_entries_room_idx" ON "timetable_entries" ("school_id", "version_id", "classroom_id", "weekday", "start_minute", "end_minute");
CREATE INDEX "timetable_entries_section_idx" ON "timetable_entries" ("school_id", "version_id", "section_id", "weekday", "start_minute", "end_minute");
CREATE INDEX "timetable_overrides_date_idx" ON "timetable_overrides" ("school_id", "branch_id", "override_date", "status");
CREATE INDEX "academic_calendar_scope_idx" ON "academic_calendar_items" ("school_id", "academic_session_id", "visibility", "start_at", "end_at");

-- 9. Row-Level Security across all Phase 19 Academic & Timetable Tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'grade_levels',
    'academic_streams',
    'classrooms',
    'school_shifts',
    'working_day_configs',
    'period_templates',
    'period_slots',
    'academic_classes',
    'class_sections',
    'subjects',
    'subject_groups',
    'curriculums',
    'curriculum_subjects',
    'teaching_groups',
    'teaching_group_members',
    'student_subject_enrollments',
    'teacher_subject_qualifications',
    'teacher_academic_assignments',
    'class_teacher_assignments',
    'teacher_availabilities',
    'academic_holidays',
    'academic_calendar_items',
    'timetables',
    'timetable_versions',
    'timetable_entries',
    'timetable_generation_jobs',
    'timetable_conflicts',
    'timetable_publications',
    'timetable_overrides',
    'substitute_teacher_assignments',
    'academic_import_batches',
    'academic_import_rows'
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
  "grade_levels", "academic_streams", "classrooms", "school_shifts", "working_day_configs",
  "period_templates", "period_slots", "academic_classes", "class_sections", "subjects",
  "subject_groups", "curriculums", "curriculum_subjects", "teaching_groups", "teaching_group_members",
  "student_subject_enrollments", "teacher_subject_qualifications", "teacher_academic_assignments",
  "class_teacher_assignments", "teacher_availabilities", "academic_holidays", "academic_calendar_items",
  "timetables", "timetable_versions", "timetable_entries", "timetable_generation_jobs",
  "timetable_conflicts", "timetable_publications", "timetable_overrides", "substitute_teacher_assignments",
  "academic_import_batches", "academic_import_rows"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "grade_levels", "academic_streams", "classrooms", "school_shifts", "working_day_configs",
  "period_templates", "period_slots", "academic_classes", "class_sections", "subjects",
  "subject_groups", "curriculums", "curriculum_subjects", "teaching_groups", "teaching_group_members",
  "student_subject_enrollments", "teacher_subject_qualifications", "teacher_academic_assignments",
  "class_teacher_assignments", "teacher_availabilities", "academic_holidays", "academic_calendar_items",
  "timetables", "timetable_versions", "timetable_entries", "timetable_generation_jobs",
  "timetable_conflicts", "timetable_publications", "timetable_overrides", "substitute_teacher_assignments",
  "academic_import_batches", "academic_import_rows"
TO arclivo_backup;

-- 10. Activate Phase 19 Academic & Timetable Permissions & Role Grants
INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
)
VALUES
  (gen_random_uuid(), 'academics.view', 'Academics View', 'Allows viewing academic structure, classes, subjects, and calendars.', 'academics', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'CLASS'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.manage_grades', 'Academics Manage Grades', 'Allows configuring school grade levels and promotion mappings.', 'academics', 'manage_grades', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.manage_streams', 'Academics Manage Streams', 'Allows managing academic streams and senior eligibility.', 'academics', 'manage_streams', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.manage_classrooms', 'Academics Manage Classrooms', 'Allows managing rooms, labs, capacities, and room availability.', 'academics', 'manage_classrooms', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.manage_periods', 'Academics Manage Periods', 'Allows configuring shifts, working days, and period bell templates.', 'academics', 'manage_periods', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.manage_calendar', 'Academics Manage Calendar', 'Allows creating internal academic calendar entries and holidays.', 'academics', 'manage_calendar', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.allocate_students', 'Academics Allocate Students', 'Allows allocating students to sections and roll numbers.', 'academics', 'allocate_students', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.manage_student_subjects', 'Academics Manage Student Subjects', 'Allows managing compulsory, elective, and teaching group enrollments.', 'academics', 'manage_student_subjects', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.assign_teachers', 'Academics Assign Teachers', 'Allows configuring teacher subject qualifications, availability, and teaching assignments.', 'academics', 'assign_teachers', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.assign_class_teachers', 'Academics Assign Class Teachers', 'Allows assigning and updating primary and assistant class teachers.', 'academics', 'assign_class_teachers', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.view_workload', 'Academics View Workload', 'Allows viewing scheduled teacher workload utilization and distribution.', 'academics', 'view_workload', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.import', 'Academics Import', 'Allows validated CSV and XLSX academic bulk imports.', 'academics', 'import', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'academics.reports', 'Academics Reports', 'Allows viewing and exporting academic structure and utilization reports.', 'academics', 'reports', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable.generate', 'Timetable Generate', 'Allows launching and cancelling automatic timetable solver jobs.', 'timetable', 'generate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable.validate', 'Timetable Validate', 'Allows running hard and soft constraint validation over timetable versions.', 'timetable', 'validate', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable.approve', 'Timetable Approve', 'Allows approving conflict-free timetable versions prior to publication.', 'timetable', 'approve', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable.manage_overrides', 'Timetable Manage Overrides', 'Allows managing date-specific schedule overrides without modifying published baselines.', 'timetable', 'manage_overrides', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable.manage_substitutions', 'Timetable Manage Substitutions', 'Allows assigning free qualified substitute teachers to overridden periods.', 'timetable', 'manage_substitutions', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'timetable.export', 'Timetable Export', 'Allows generating printable timetable PDFs and approved schedule exports.', 'timetable', 'export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'CLASS'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

UPDATE "permissions"
SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'academic_sessions.view', 'academic_sessions.create', 'academic_sessions.update', 'academic_sessions.archive', 'academic_sessions.manage',
  'classes.view', 'classes.create', 'classes.update', 'classes.archive', 'classes.manage',
  'sections.view', 'sections.create', 'sections.update', 'sections.archive', 'sections.manage',
  'subjects.view', 'subjects.create', 'subjects.update', 'subjects.archive', 'subjects.manage',
  'curriculum.view', 'curriculum.create', 'curriculum.update', 'curriculum.manage',
  'timetable.view', 'timetable.create', 'timetable.update', 'timetable.publish', 'timetable.manage'
);

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'ACADEMIC_COORDINATOR', 'PRINCIPAL')
  AND p."module" IN ('academics', 'classes', 'sections', 'subjects', 'curriculum', 'timetable', 'academic_sessions')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
