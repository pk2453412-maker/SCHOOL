-- Phase 20: Enterprise Attendance, Employee Time Tracking & Leave Management System
-- Additive PostgreSQL migration reusing existing Student, Employee, Branch, AcademicSession & Timetable models.

ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'ATTENDANCE';

-- 1. Phase 20 Enums
CREATE TYPE "AttendancePolicyTarget" AS ENUM (
  'SCHOOL',
  'BRANCH',
  'GRADE_LEVEL',
  'EMPLOYEE_CATEGORY',
  'DEPARTMENT',
  'SHIFT'
);

CREATE TYPE "AttendanceRecordingMethod" AS ENUM (
  'DAILY_ONLY',
  'PERIOD_ONLY',
  'DAILY_AND_PERIOD',
  'POLICY_DERIVED_FROM_PERIODS'
);

CREATE TYPE "StudentAttendanceStatus" AS ENUM (
  'NOT_MARKED',
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'APPROVED_LEAVE',
  'EXCUSED_ABSENCE',
  'NOT_REQUIRED'
);

CREATE TYPE "EmployeeAttendanceStatus" AS ENUM (
  'NOT_MARKED',
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'PAID_LEAVE',
  'UNPAID_LEAVE',
  'HOLIDAY',
  'WEEKLY_OFF',
  'ON_DUTY',
  'INCOMPLETE_CHECK_OUT',
  'NOT_REQUIRED'
);

CREATE TYPE "EmployeePunchEventType" AS ENUM (
  'CHECK_IN',
  'CHECK_OUT',
  'BREAK_START',
  'BREAK_END'
);

CREATE TYPE "AttendanceEventSource" AS ENUM (
  'MANUAL_TEACHER',
  'MANUAL_HR',
  'SELF_PORTAL',
  'QR_CHALLENGE',
  'DEVICE_ADAPTER',
  'SIMULATED_DEVICE',
  'OFFLINE_SYNC',
  'LEAVE_RECONCILIATION'
);

CREATE TYPE "AttendanceSubmissionState" AS ENUM (
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'FINALIZED',
  'LOCKED',
  'REOPENED'
);

CREATE TYPE "AttendanceCorrectionStatus" AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED'
);

CREATE TYPE "LeaveLifecycleStatus" AS ENUM (
  'DRAFT',
  'SUBMITTED',
  'PENDING_APPROVAL',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
  'CANCELLATION_REQUESTED',
  'CANCELLED',
  'COMPLETED'
);

CREATE TYPE "LeaveTransactionType" AS ENUM (
  'OPENING',
  'ACCRUAL',
  'RESERVE',
  'DEDUCT',
  'RESTORE',
  'CARRY_FORWARD',
  'EXPIRE',
  'ADJUSTMENT'
);

CREATE TYPE "LeaveUnitDuration" AS ENUM (
  'FULL_DAY',
  'FIRST_HALF',
  'SECOND_HALF'
);

-- 2. Employee Shifts & Attendance Policies
CREATE TABLE "employee_work_shifts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_time" VARCHAR(8) NOT NULL,
  "end_time" VARCHAR(8) NOT NULL,
  "start_minute" INTEGER NOT NULL,
  "end_minute" INTEGER NOT NULL,
  "is_overnight" BOOLEAN NOT NULL DEFAULT false,
  "break_minutes" INTEGER NOT NULL DEFAULT 30,
  "grace_minutes" INTEGER NOT NULL DEFAULT 10,
  "working_weekdays" JSONB NOT NULL DEFAULT '[1,2,3,4,5]'::jsonb,
  "applicable_categories" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "employee_work_shifts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_work_shifts_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "employee_work_shifts_code_unique" UNIQUE ("school_id", "branch_id", "code"),
  CONSTRAINT "employee_work_shifts_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_work_shifts_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_shift_assignments" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "work_shift_id" UUID NOT NULL,
  "assignment_kind" VARCHAR(24) NOT NULL DEFAULT 'PERMANENT',
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "employee_shift_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_shift_assignments_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "employee_shift_assignments_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_shift_assignments_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_shift_assignments_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_shift_assignments_shift_fk" FOREIGN KEY ("work_shift_id", "school_id") REFERENCES "employee_work_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "attendance_policies" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "academic_session_id" UUID,
  "grade_level_id" UUID,
  "department_id" UUID,
  "work_shift_id" UUID,
  "target_scope" "AttendancePolicyTarget" NOT NULL DEFAULT 'SCHOOL',
  "audience" VARCHAR(24) NOT NULL DEFAULT 'STUDENT',
  "name" VARCHAR(140) NOT NULL,
  "version_number" INTEGER NOT NULL DEFAULT 1,
  "recording_method" "AttendanceRecordingMethod" NOT NULL DEFAULT 'DAILY_ONLY',
  "late_threshold_minutes" INTEGER NOT NULL DEFAULT 15,
  "early_departure_threshold_minutes" INTEGER NOT NULL DEFAULT 15,
  "min_working_minutes" INTEGER NOT NULL DEFAULT 240,
  "half_day_threshold_minutes" INTEGER NOT NULL DEFAULT 180,
  "grace_period_minutes" INTEGER NOT NULL DEFAULT 10,
  "correction_window_days" INTEGER NOT NULL DEFAULT 7,
  "submission_deadline_time" VARCHAR(8) NOT NULL DEFAULT '17:00',
  "present_weight_for_late_hundredths" INTEGER NOT NULL DEFAULT 100,
  "half_day_weight_hundredths" INTEGER NOT NULL DEFAULT 50,
  "count_approved_leave_as_present" BOOLEAN NOT NULL DEFAULT false,
  "count_excused_as_present" BOOLEAN NOT NULL DEFAULT true,
  "low_attendance_alert_percent" INTEGER NOT NULL DEFAULT 75,
  "overtime_eligible" BOOLEAN NOT NULL DEFAULT false,
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "attendance_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_policies_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "attendance_policies_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "attendance_policies_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "attendance_policies_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 3. Student Daily & Period Attendance + Reconciliation
CREATE TABLE "student_attendance_sessions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "attendance_date" DATE NOT NULL,
  "academic_class_id" UUID NOT NULL,
  "section_id" UUID,
  "teaching_group_id" UUID,
  "timetable_entry_id" UUID,
  "timetable_version_id" UUID,
  "subject_id" UUID,
  "recording_mode" VARCHAR(16) NOT NULL DEFAULT 'DAILY',
  "policy_id" UUID,
  "submission_state" "AttendanceSubmissionState" NOT NULL DEFAULT 'DRAFT',
  "total_eligible" INTEGER NOT NULL DEFAULT 0,
  "marked_count" INTEGER NOT NULL DEFAULT 0,
  "submitted_by_user_id" UUID,
  "submitted_at" TIMESTAMPTZ(3),
  "finalized_by_user_id" UUID,
  "finalized_at" TIMESTAMPTZ(3),
  "locked_by_user_id" UUID,
  "locked_at" TIMESTAMPTZ(3),
  "reopened_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_attendance_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_attendance_sessions_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "student_attendance_sessions_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_sessions_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_sessions_session_fk" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_sessions_class_fk" FOREIGN KEY ("academic_class_id", "school_id") REFERENCES "academic_classes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_sessions_sec_fk" FOREIGN KEY ("section_id", "school_id") REFERENCES "class_sections"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_sessions_policy_fk" FOREIGN KEY ("policy_id", "school_id") REFERENCES "attendance_policies"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_daily_attendances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "session_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "student_enrollment_id" UUID NOT NULL,
  "attendance_date" DATE NOT NULL,
  "status" "StudentAttendanceStatus" NOT NULL DEFAULT 'NOT_MARKED',
  "is_late" BOOLEAN NOT NULL DEFAULT false,
  "late_minutes" INTEGER NOT NULL DEFAULT 0,
  "source" "AttendanceEventSource" NOT NULL DEFAULT 'MANUAL_TEACHER',
  "source_event_id" VARCHAR(120),
  "marked_by_user_id" UUID,
  "remarks" VARCHAR(400),
  "is_discrepancy_flagged" BOOLEAN NOT NULL DEFAULT false,
  "discrepancy_notes" VARCHAR(400),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_daily_attendances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_daily_attendances_unique" UNIQUE ("school_id", "session_id", "student_id"),
  CONSTRAINT "student_daily_attendances_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_daily_attendances_sess_fk" FOREIGN KEY ("session_id", "school_id") REFERENCES "student_attendance_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_daily_attendances_student_fk" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_daily_attendances_enr_fk" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "student_period_attendances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "session_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "attendance_date" DATE NOT NULL,
  "timetable_entry_id" UUID NOT NULL,
  "timetable_version_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "teaching_group_id" UUID,
  "student_id" UUID NOT NULL,
  "student_enrollment_id" UUID NOT NULL,
  "conducted_by_employee_id" UUID,
  "status" "StudentAttendanceStatus" NOT NULL DEFAULT 'NOT_MARKED',
  "late_minutes" INTEGER NOT NULL DEFAULT 0,
  "source" "AttendanceEventSource" NOT NULL DEFAULT 'MANUAL_TEACHER',
  "remarks" VARCHAR(400),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_period_attendances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_period_attendances_unique" UNIQUE ("school_id", "attendance_date", "timetable_entry_id", "student_id"),
  CONSTRAINT "student_period_attendances_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_period_attendances_sess_fk" FOREIGN KEY ("session_id", "school_id") REFERENCES "student_attendance_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_period_attendances_tt_entry_fk" FOREIGN KEY ("timetable_entry_id", "school_id") REFERENCES "timetable_entries"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_period_attendances_student_fk" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_period_attendances_enr_fk" FOREIGN KEY ("student_enrollment_id", "school_id") REFERENCES "student_enrollments"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 4. Employee Immutable Raw Time Events, Daily Summaries & Devices
CREATE TABLE "attendance_devices" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "device_code" VARCHAR(48) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "device_type" VARCHAR(32) NOT NULL DEFAULT 'GATEWAY',
  "api_key_hash" VARCHAR(128) NOT NULL,
  "is_simulated" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "last_heartbeat_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "attendance_devices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_devices_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "attendance_devices_code_unique" UNIQUE ("school_id", "device_code"),
  CONSTRAINT "attendance_devices_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "attendance_devices_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_attendance_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "event_type" "EmployeePunchEventType" NOT NULL,
  "server_recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "device_recorded_at" TIMESTAMPTZ(3),
  "attendance_date" DATE NOT NULL,
  "source" "AttendanceEventSource" NOT NULL,
  "source_event_id" VARCHAR(120) NOT NULL,
  "device_id" UUID,
  "verification_status" VARCHAR(24) NOT NULL DEFAULT 'VERIFIED',
  "is_offline_synced" BOOLEAN NOT NULL DEFAULT false,
  "recorded_by_user_id" UUID,
  "notes" VARCHAR(300),

  CONSTRAINT "employee_attendance_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_attendance_events_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "employee_attendance_events_idem_unique" UNIQUE ("school_id", "source", "source_event_id"),
  CONSTRAINT "employee_attendance_events_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_attendance_events_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_attendance_events_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_attendance_events_dev_fk" FOREIGN KEY ("device_id", "school_id") REFERENCES "attendance_devices"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "employee_daily_attendances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "attendance_date" DATE NOT NULL,
  "work_shift_id" UUID,
  "policy_id" UUID,
  "status" "EmployeeAttendanceStatus" NOT NULL DEFAULT 'NOT_MARKED',
  "first_check_in_at" TIMESTAMPTZ(3),
  "last_check_out_at" TIMESTAMPTZ(3),
  "scheduled_minutes" INTEGER NOT NULL DEFAULT 0,
  "worked_minutes" INTEGER NOT NULL DEFAULT 0,
  "break_minutes" INTEGER NOT NULL DEFAULT 0,
  "late_minutes" INTEGER NOT NULL DEFAULT 0,
  "early_departure_minutes" INTEGER NOT NULL DEFAULT 0,
  "approved_overtime_minutes" INTEGER NOT NULL DEFAULT 0,
  "is_incomplete_checkout" BOOLEAN NOT NULL DEFAULT false,
  "is_finalized" BOOLEAN NOT NULL DEFAULT false,
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "source" "AttendanceEventSource" NOT NULL DEFAULT 'MANUAL_HR',
  "remarks" VARCHAR(400),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "employee_daily_attendances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_daily_attendances_unique" UNIQUE ("school_id", "employee_id", "attendance_date"),
  CONSTRAINT "employee_daily_attendances_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_daily_attendances_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_daily_attendances_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "employee_daily_attendances_shift_fk" FOREIGN KEY ("work_shift_id", "school_id") REFERENCES "employee_work_shifts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 5. QR Attendance Sessions & Corrections & Period Finalization / Payroll Snapshot
CREATE TABLE "qr_attendance_sessions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID,
  "target_kind" VARCHAR(32) NOT NULL DEFAULT 'EMPLOYEE',
  "class_section_id" UUID,
  "timetable_entry_id" UUID,
  "challenge_nonce_hash" VARCHAR(128) NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "is_revoked" BOOLEAN NOT NULL DEFAULT false,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "qr_attendance_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qr_attendance_sessions_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "qr_attendance_sessions_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "qr_attendance_sessions_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "qr_attendance_scans" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "qr_session_id" UUID NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "entity_id" UUID NOT NULL,
  "scanned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "qr_attendance_scans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qr_attendance_scans_unique" UNIQUE ("school_id", "qr_session_id", "entity_id"),
  CONSTRAINT "qr_attendance_scans_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "qr_attendance_scans_sess_fk" FOREIGN KEY ("qr_session_id", "school_id") REFERENCES "qr_attendance_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "attendance_correction_requests" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "target_domain" VARCHAR(32) NOT NULL,
  "target_record_id" UUID NOT NULL,
  "attendance_date" DATE NOT NULL,
  "previous_status" VARCHAR(32) NOT NULL,
  "requested_status" VARCHAR(32) NOT NULL,
  "previous_check_in" TIMESTAMPTZ(3),
  "requested_check_in" TIMESTAMPTZ(3),
  "previous_check_out" TIMESTAMPTZ(3),
  "requested_check_out" TIMESTAMPTZ(3),
  "reason" VARCHAR(500) NOT NULL,
  "supporting_file_asset_id" UUID,
  "status" "AttendanceCorrectionStatus" NOT NULL DEFAULT 'PENDING',
  "requested_by_user_id" UUID NOT NULL,
  "reviewed_by_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(3),
  "review_notes" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "attendance_correction_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_correction_requests_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "attendance_correction_requests_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "attendance_correction_requests_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "attendance_lock_periods" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "year_month" VARCHAR(7) NOT NULL,
  "period_start" DATE NOT NULL,
  "period_end" DATE NOT NULL,
  "status" "AttendanceSubmissionState" NOT NULL DEFAULT 'FINALIZED',
  "total_eligible_employees" INTEGER NOT NULL DEFAULT 0,
  "unresolved_exceptions_count" INTEGER NOT NULL DEFAULT 0,
  "locked_by_user_id" UUID NOT NULL,
  "locked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reopened_by_user_id" UUID,
  "reopened_at" TIMESTAMPTZ(3),
  "reopened_reason" VARCHAR(400),

  CONSTRAINT "attendance_lock_periods_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_lock_periods_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "attendance_lock_periods_unique" UNIQUE ("school_id", "branch_id", "year_month"),
  CONSTRAINT "attendance_lock_periods_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "attendance_lock_periods_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "payroll_attendance_snapshots" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "lock_period_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "year_month" VARCHAR(7) NOT NULL,
  "scheduled_working_days" INTEGER NOT NULL DEFAULT 0,
  "present_days_hundredths" INTEGER NOT NULL DEFAULT 0,
  "paid_leave_hundredths" INTEGER NOT NULL DEFAULT 0,
  "unpaid_leave_hundredths" INTEGER NOT NULL DEFAULT 0,
  "half_days_hundredths" INTEGER NOT NULL DEFAULT 0,
  "weekly_off_days" INTEGER NOT NULL DEFAULT 0,
  "holiday_days" INTEGER NOT NULL DEFAULT 0,
  "approved_overtime_minutes" INTEGER NOT NULL DEFAULT 0,
  "unresolved_exceptions_count" INTEGER NOT NULL DEFAULT 0,
  "snapshot_version" INTEGER NOT NULL DEFAULT 1,
  "snapshot_hash" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "payroll_attendance_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payroll_attendance_snapshots_unique" UNIQUE ("school_id", "lock_period_id", "employee_id", "snapshot_version"),
  CONSTRAINT "payroll_attendance_snapshots_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payroll_attendance_snapshots_lock_fk" FOREIGN KEY ("lock_period_id", "school_id") REFERENCES "attendance_lock_periods"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payroll_attendance_snapshots_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 6. Leave Types, Effective Policies, Transaction-Led Balances & Multi-Level Applications
CREATE TABLE "leave_types" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(400),
  "is_paid" BOOLEAN NOT NULL DEFAULT true,
  "applicable_audience" VARCHAR(24) NOT NULL DEFAULT 'EMPLOYEE',
  "requires_document" BOOLEAN NOT NULL DEFAULT false,
  "min_days_hundredths" INTEGER NOT NULL DEFAULT 50,
  "max_days_hundredths" INTEGER NOT NULL DEFAULT 3000,
  "allow_half_day" BOOLEAN NOT NULL DEFAULT true,
  "carry_forward_enabled" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_types_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_types_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "leave_types_code_unique" UNIQUE ("school_id", "code"),
  CONSTRAINT "leave_types_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "leave_policies" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "leave_type_id" UUID NOT NULL,
  "name" VARCHAR(140) NOT NULL,
  "annual_entitlement_hundredths" INTEGER NOT NULL DEFAULT 1200,
  "accrual_frequency" VARCHAR(24) NOT NULL DEFAULT 'MONTHLY',
  "accrual_amount_hundredths" INTEGER NOT NULL DEFAULT 100,
  "allow_during_probation" BOOLEAN NOT NULL DEFAULT true,
  "prorate_on_join" BOOLEAN NOT NULL DEFAULT true,
  "max_consecutive_days" INTEGER NOT NULL DEFAULT 15,
  "advance_notice_days" INTEGER NOT NULL DEFAULT 0,
  "carry_forward_max_hundredths" INTEGER NOT NULL DEFAULT 0,
  "count_non_working_days" BOOLEAN NOT NULL DEFAULT false,
  "approval_levels" INTEGER NOT NULL DEFAULT 1,
  "allow_self_approval" BOOLEAN NOT NULL DEFAULT false,
  "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
  "effective_to" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_policies_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "leave_policies_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_policies_type_fk" FOREIGN KEY ("leave_type_id", "school_id") REFERENCES "leave_types"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "leave_balances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "leave_type_id" UUID NOT NULL,
  "policy_id" UUID,
  "year_cycle" INTEGER NOT NULL,
  "opening_hundredths" INTEGER NOT NULL DEFAULT 0,
  "accrued_hundredths" INTEGER NOT NULL DEFAULT 0,
  "used_hundredths" INTEGER NOT NULL DEFAULT 0,
  "pending_reserved_hundredths" INTEGER NOT NULL DEFAULT 0,
  "carry_forward_hundredths" INTEGER NOT NULL DEFAULT 0,
  "expired_hundredths" INTEGER NOT NULL DEFAULT 0,
  "adjusted_hundredths" INTEGER NOT NULL DEFAULT 0,
  "available_hundredths" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_balances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_balances_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "leave_balances_unique" UNIQUE ("school_id", "employee_id", "leave_type_id", "year_cycle"),
  CONSTRAINT "leave_balances_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_balances_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_balances_type_fk" FOREIGN KEY ("leave_type_id", "school_id") REFERENCES "leave_types"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_balances_policy_fk" FOREIGN KEY ("policy_id", "school_id") REFERENCES "leave_policies"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "leave_applications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "academic_session_id" UUID,
  "applicant_kind" VARCHAR(16) NOT NULL DEFAULT 'EMPLOYEE',
  "employee_id" UUID,
  "student_id" UUID,
  "guardian_user_id" UUID,
  "leave_type_id" UUID NOT NULL,
  "policy_id" UUID,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "unit_duration" "LeaveUnitDuration" NOT NULL DEFAULT 'FULL_DAY',
  "calculated_days_hundredths" INTEGER NOT NULL,
  "working_days_count" INTEGER NOT NULL DEFAULT 0,
  "holidays_excluded_count" INTEGER NOT NULL DEFAULT 0,
  "general_reason" VARCHAR(500),
  "supporting_file_asset_id" UUID,
  "handover_notes" VARCHAR(400),
  "status" "LeaveLifecycleStatus" NOT NULL DEFAULT 'SUBMITTED',
  "current_step" INTEGER NOT NULL DEFAULT 1,
  "total_steps" INTEGER NOT NULL DEFAULT 1,
  "submitted_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_applications_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "leave_applications_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_applications_branch_fk" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_applications_emp_fk" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_applications_stu_fk" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_applications_type_fk" FOREIGN KEY ("leave_type_id", "school_id") REFERENCES "leave_types"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "leave_balance_transactions" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "balance_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "leave_type_id" UUID NOT NULL,
  "tx_type" "LeaveTransactionType" NOT NULL,
  "delta_hundredths" INTEGER NOT NULL,
  "balance_after_hundredths" INTEGER NOT NULL,
  "application_id" UUID,
  "idempotency_key" VARCHAR(140),
  "reason" VARCHAR(300) NOT NULL,
  "actor_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_balance_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_balance_transactions_idem_unique" UNIQUE ("school_id", "idempotency_key"),
  CONSTRAINT "leave_balance_transactions_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_balance_transactions_bal_fk" FOREIGN KEY ("balance_id", "school_id") REFERENCES "leave_balances"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_balance_transactions_app_fk" FOREIGN KEY ("application_id", "school_id") REFERENCES "leave_applications"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "leave_approval_steps" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "application_id" UUID NOT NULL,
  "step_order" INTEGER NOT NULL,
  "required_role_key" VARCHAR(64) NOT NULL,
  "assigned_approver_user_id" UUID,
  "decision" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "acted_by_user_id" UUID,
  "comments" VARCHAR(400),
  "acted_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_approval_steps_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_approval_steps_unique" UNIQUE ("school_id", "application_id", "step_order"),
  CONSTRAINT "leave_approval_steps_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "leave_approval_steps_app_fk" FOREIGN KEY ("application_id", "school_id") REFERENCES "leave_applications"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "student_attendance_alerts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "alert_date" DATE NOT NULL,
  "alert_type" VARCHAR(32) NOT NULL,
  "channel" VARCHAR(24) NOT NULL DEFAULT 'IN_APP',
  "dedupe_key" VARCHAR(140) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
  "delivered_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_attendance_alerts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_attendance_alerts_dedupe_unique" UNIQUE ("school_id", "dedupe_key"),
  CONSTRAINT "student_attendance_alerts_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_attendance_alerts_stu_fk" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "attendance_import_batches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "entity_scope" VARCHAR(24) NOT NULL,
  "file_name" VARCHAR(255) NOT NULL,
  "file_type" VARCHAR(16) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'UPLOADED',
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "valid_rows" INTEGER NOT NULL DEFAULT 0,
  "invalid_rows" INTEGER NOT NULL DEFAULT 0,
  "imported_rows" INTEGER NOT NULL DEFAULT 0,
  "failed_rows" INTEGER NOT NULL DEFAULT 0,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),

  CONSTRAINT "attendance_import_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_import_batches_id_school_unique" UNIQUE ("id", "school_id"),
  CONSTRAINT "attendance_import_batches_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "attendance_import_rows" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "batch_id" UUID NOT NULL,
  "row_number" INTEGER NOT NULL,
  "raw_payload" JSONB NOT NULL,
  "validation_errors" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "row_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "error_message" VARCHAR(400),

  CONSTRAINT "attendance_import_rows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_import_rows_unique" UNIQUE ("school_id", "batch_id", "row_number"),
  CONSTRAINT "attendance_import_rows_school_fk" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "attendance_import_rows_batch_fk" FOREIGN KEY ("batch_id", "school_id") REFERENCES "attendance_import_batches"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 7. Performance Indexes
CREATE INDEX "student_att_sess_lookup_idx" ON "student_attendance_sessions" ("school_id", "branch_id", "attendance_date", "section_id");
CREATE INDEX "student_daily_att_lookup_idx" ON "student_daily_attendances" ("school_id", "student_id", "attendance_date", "status");
CREATE INDEX "student_period_att_lookup_idx" ON "student_period_attendances" ("school_id", "student_id", "attendance_date", "subject_id");
CREATE INDEX "employee_att_ev_lookup_idx" ON "employee_attendance_events" ("school_id", "employee_id", "attendance_date", "server_recorded_at");
CREATE INDEX "employee_daily_att_lookup_idx" ON "employee_daily_attendances" ("school_id", "branch_id", "attendance_date", "status");
CREATE INDEX "leave_apps_lookup_idx" ON "leave_applications" ("school_id", "branch_id", "status", "start_date", "end_date");

-- 8. Row-Level Security across all Phase 20 Attendance & Leave Tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'employee_work_shifts',
    'employee_shift_assignments',
    'attendance_policies',
    'student_attendance_sessions',
    'student_daily_attendances',
    'student_period_attendances',
    'attendance_devices',
    'employee_attendance_events',
    'employee_daily_attendances',
    'qr_attendance_sessions',
    'qr_attendance_scans',
    'attendance_correction_requests',
    'attendance_lock_periods',
    'payroll_attendance_snapshots',
    'leave_types',
    'leave_policies',
    'leave_balances',
    'leave_applications',
    'leave_balance_transactions',
    'leave_approval_steps',
    'student_attendance_alerts',
    'attendance_import_batches',
    'attendance_import_rows'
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
  "employee_work_shifts", "employee_shift_assignments", "attendance_policies",
  "student_attendance_sessions", "student_daily_attendances", "student_period_attendances",
  "attendance_devices", "employee_attendance_events", "employee_daily_attendances",
  "qr_attendance_sessions", "qr_attendance_scans", "attendance_correction_requests",
  "attendance_lock_periods", "payroll_attendance_snapshots",
  "leave_types", "leave_policies", "leave_balances", "leave_applications",
  "leave_balance_transactions", "leave_approval_steps",
  "student_attendance_alerts", "attendance_import_batches", "attendance_import_rows"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "employee_work_shifts", "employee_shift_assignments", "attendance_policies",
  "student_attendance_sessions", "student_daily_attendances", "student_period_attendances",
  "attendance_devices", "employee_attendance_events", "employee_daily_attendances",
  "qr_attendance_sessions", "qr_attendance_scans", "attendance_correction_requests",
  "attendance_lock_periods", "payroll_attendance_snapshots",
  "leave_types", "leave_policies", "leave_balances", "leave_applications",
  "leave_balance_transactions", "leave_approval_steps",
  "student_attendance_alerts", "attendance_import_batches", "attendance_import_rows"
TO arclivo_backup;

-- 9. Activate Phase 20 Permissions & Default Role Grants
INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
)
VALUES
  (gen_random_uuid(), 'attendance.submit', 'Attendance Submit', 'Allows submitting drafted class or department attendance.', 'attendance', 'submit', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'CLASS'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.finalize', 'Attendance Finalize', 'Allows locking finalized daily or monthly attendance periods.', 'attendance', 'finalize', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.reopen', 'Attendance Reopen', 'Allows audited reopening of locked attendance periods.', 'attendance', 'reopen', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.manage_policies', 'Attendance Manage Policies', 'Allows managing effective-dated school attendance rules.', 'attendance', 'manage_policies', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.manage_shifts', 'Attendance Manage Shifts', 'Allows configuring staff shifts and shift assignments.', 'attendance', 'manage_shifts', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.manage_qr', 'Attendance Manage QR', 'Allows opening short-lived signed QR attendance challenges.', 'attendance', 'manage_qr', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'CLASS'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.manage_devices', 'Attendance Manage Devices', 'Allows registering and revoking attendance device adapters.', 'attendance', 'manage_devices', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.import', 'Attendance Import', 'Allows validated bulk CSV and XLSX attendance imports.', 'attendance', 'import', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'attendance.reports', 'Attendance Reports', 'Allows viewing attendance registers, percentages, and exceptions.', 'attendance', 'reports', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.apply', 'Leave Apply', 'Allows applying for eligible employee or linked student leave.', 'leave', 'apply', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'OWN'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.view_assigned', 'Leave View Assigned', 'Allows reviewing team or class leave applications.', 'leave', 'view_assigned', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope",'CLASS'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.cancel', 'Leave Cancel', 'Allows cancelling eligible leave requests and restoring balances.', 'leave', 'cancel', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'OWN'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.manage_policies', 'Leave Manage Policies', 'Allows configuring leave types and effective-dated leave policies.', 'leave', 'manage_policies', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.manage_balances', 'Leave Manage Balances', 'Allows allocating and accruing leave balance ledgers.', 'leave', 'manage_balances', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.adjust_balance', 'Leave Adjust Balance', 'Allows audited manual leave balance transactions.', 'leave', 'adjust_balance', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'leave.reports', 'Leave Reports', 'Allows viewing leave utilization and approval metrics.', 'leave', 'reports', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

UPDATE "permissions"
SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'attendance.view', 'attendance.mark', 'attendance.correct', 'attendance.approve', 'attendance.export',
  'leave.view', 'leave.request', 'leave.approve', 'leave.manage', 'hr.manage_leave'
);

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'HR_MANAGER', 'PRINCIPAL')
  AND p."module" IN ('attendance', 'leave')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
