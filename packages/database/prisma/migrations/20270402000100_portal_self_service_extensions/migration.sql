-- Phase 28: Portal Self-Service Extensions
-- Enums
CREATE TYPE "PortalRequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFORMATION_REQUIRED', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "PortalRequestCategory" AS ENUM ('PROFILE_CORRECTION', 'ATTENDANCE_CORRECTION', 'DOCUMENT_REQUEST', 'FEE_ENQUIRY', 'ACADEMIC_ENQUIRY', 'TECHNICAL_ISSUE', 'GENERAL_SUPPORT', 'OTHER');
CREATE TYPE "MeetingSlotStatus" AS ENUM ('AVAILABLE', 'BOOKED', 'CANCELLED', 'BLOCKED');
CREATE TYPE "MeetingBookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED_BY_PARENT', 'CANCELLED_BY_TEACHER', 'COMPLETED', 'NO_SHOW');

-- Tables
CREATE TABLE "portal_profile_correction_requests" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "request_category" "PortalRequestCategory" NOT NULL,
    "entity_type" VARCHAR(32) NOT NULL,
    "entity_id" UUID NOT NULL,
    "current_values_json" JSONB NOT NULL DEFAULT '{}',
    "requested_values_json" JSONB NOT NULL DEFAULT '{}',
    "reason" VARCHAR(500) NOT NULL,
    "status" "PortalRequestStatus" NOT NULL DEFAULT 'DRAFT',
    "reviewed_by_user_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "review_notes" VARCHAR(500),
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "portal_profile_correction_requests_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_service_requests" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "request_category" "PortalRequestCategory" NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
    "status" "PortalRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "assigned_to_user_id" UUID,
    "assigned_at" TIMESTAMPTZ(3),
    "resolution_notes" VARCHAR(1000),
    "resolved_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "portal_service_requests_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_parent_teacher_meetings" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "academic_session_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(500),
    "meeting_date" DATE NOT NULL,
    "start_time" TIMESTAMPTZ(3) NOT NULL,
    "end_time" TIMESTAMPTZ(3) NOT NULL,
    "location" VARCHAR(200),
    "slot_duration_minutes" INTEGER NOT NULL DEFAULT 15,
    "booking_opens_at" TIMESTAMPTZ(3) NOT NULL,
    "booking_closes_at" TIMESTAMPTZ(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "portal_parent_teacher_meetings_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_parent_teacher_meeting_slots" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "start_time" TIMESTAMPTZ(3) NOT NULL,
    "end_time" TIMESTAMPTZ(3) NOT NULL,
    "status" "MeetingSlotStatus" NOT NULL DEFAULT 'AVAILABLE',
    "booked_by_user_id" UUID,
    "booked_at" TIMESTAMPTZ(3),
    "notes" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "portal_parent_teacher_meeting_slots_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_parent_teacher_meeting_bookings" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "slot_id" UUID NOT NULL,
    "guardian_user_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "MeetingBookingStatus" NOT NULL DEFAULT 'PENDING',
    "cancel_reason" VARCHAR(300),
    "cancelled_by" VARCHAR(32),
    "cancelled_at" TIMESTAMPTZ(3),
    "teacher_notes" VARCHAR(500),
    "guardian_notes" VARCHAR(500),
    "meeting_notes" VARCHAR(1000),
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "portal_parent_teacher_meeting_bookings_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_user_document_access_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "document_type" VARCHAR(64) NOT NULL,
    "access_action" VARCHAR(32) NOT NULL,
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_user_document_access_events_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_user_notification_preferences" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "notification_category" VARCHAR(64) NOT NULL,
    "email_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
    "push_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
    "sms_enabled" BOOLEAN NOT NULL DEFAULT FALSE,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
    "quiet_hours_enabled" BOOLEAN NOT NULL DEFAULT FALSE,
    "quiet_hours_start" VARCHAR(8),
    "quiet_hours_end" VARCHAR(8),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "portal_user_notification_preferences_pkey" PRIMARY KEY ("id", "school_id")
);

CREATE TABLE "portal_announcement_acknowledgements" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "acknowledged_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_announcement_acknowledgements_pkey" PRIMARY KEY ("id", "school_id")
);

-- Foreign Keys
ALTER TABLE "portal_profile_correction_requests"
    ADD CONSTRAINT "portal_profile_correction_requests_school_id_fkey" 
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "portal_service_requests"
    ADD CONSTRAINT "portal_service_requests_school_id_fkey" 
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "portal_parent_teacher_meetings"
    ADD CONSTRAINT "portal_parent_teacher_meetings_school_id_fkey" 
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "portal_parent_teacher_meetings_branch_id_fkey" 
    FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "portal_parent_teacher_meeting_slots"
    ADD CONSTRAINT "portal_parent_teacher_meeting_slots_school_id_fkey" 
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "portal_parent_teacher_meeting_slots_meeting_id_fkey" 
    FOREIGN KEY ("meeting_id", "school_id") REFERENCES "portal_parent_teacher_meetings"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "portal_parent_teacher_meeting_bookings"
    ADD CONSTRAINT "portal_parent_teacher_meeting_bookings_school_id_fkey" 
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "portal_parent_teacher_meeting_bookings_meeting_id_fkey" 
    FOREIGN KEY ("meeting_id", "school_id") REFERENCES "portal_parent_teacher_meetings"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "portal_parent_teacher_meeting_bookings_slot_id_fkey" 
    FOREIGN KEY ("slot_id", "school_id") REFERENCES "portal_parent_teacher_meeting_slots"("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Indexes
CREATE INDEX "portal_profile_correction_requests_school_user_status_idx" ON "portal_profile_correction_requests"("school_id", "user_id", "status");
CREATE INDEX "portal_profile_correction_requests_school_entity_status_idx" ON "portal_profile_correction_requests"("school_id", "entity_type", "entity_id", "status");

CREATE INDEX "portal_service_requests_school_user_status_idx" ON "portal_service_requests"("school_id", "user_id", "status");
CREATE INDEX "portal_service_requests_school_category_status_idx" ON "portal_service_requests"("school_id", "request_category", "status");

CREATE INDEX "portal_parent_teacher_meetings_school_branch_session_date_idx" ON "portal_parent_teacher_meetings"("school_id", "branch_id", "academic_session_id", "meeting_date");
CREATE INDEX "portal_parent_teacher_meetings_school_active_opens_idx" ON "portal_parent_teacher_meetings"("school_id", "is_active", "booking_opens_at");

CREATE UNIQUE INDEX "portal_parent_teacher_meeting_slots_school_meeting_teacher_start_idx" ON "portal_parent_teacher_meeting_slots"("school_id", "meeting_id", "teacher_id", "start_time");
CREATE INDEX "portal_parent_teacher_meeting_slots_school_meeting_status_idx" ON "portal_parent_teacher_meeting_slots"("school_id", "meeting_id", "status");

CREATE UNIQUE INDEX "portal_parent_teacher_meeting_bookings_school_slot_idx" ON "portal_parent_teacher_meeting_bookings"("school_id", "slot_id");
CREATE INDEX "portal_parent_teacher_meeting_bookings_school_guardian_status_idx" ON "portal_parent_teacher_meeting_bookings"("school_id", "guardian_user_id", "status");
CREATE INDEX "portal_parent_teacher_meeting_bookings_school_student_idx" ON "portal_parent_teacher_meeting_bookings"("school_id", "student_id");

CREATE INDEX "portal_user_document_access_events_school_user_created_idx" ON "portal_user_document_access_events"("school_id", "user_id", "created_at");
CREATE INDEX "portal_user_document_access_events_school_document_created_idx" ON "portal_user_document_access_events"("school_id", "document_id", "created_at");

CREATE UNIQUE INDEX "portal_user_notification_preferences_school_user_membership_category_idx" ON "portal_user_notification_preferences"("school_id", "user_id", "membership_id", "notification_category");
CREATE INDEX "portal_user_notification_preferences_school_user_idx" ON "portal_user_notification_preferences"("school_id", "user_id");

CREATE UNIQUE INDEX "portal_announcement_acknowledgements_school_announcement_user_idx" ON "portal_announcement_acknowledgements"("school_id", "announcement_id", "user_id");
CREATE INDEX "portal_announcement_acknowledgements_school_user_idx" ON "portal_announcement_acknowledgements"("school_id", "user_id");

-- Row Level Security
ALTER TABLE "portal_profile_correction_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_service_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_parent_teacher_meetings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_parent_teacher_meeting_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_parent_teacher_meeting_bookings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_user_document_access_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_user_notification_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portal_announcement_acknowledgements" ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "portal_profile_correction_requests_tenant_isolation" ON "portal_profile_correction_requests"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_service_requests_tenant_isolation" ON "portal_service_requests"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_parent_teacher_meetings_tenant_isolation" ON "portal_parent_teacher_meetings"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_parent_teacher_meeting_slots_tenant_isolation" ON "portal_parent_teacher_meeting_slots"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_parent_teacher_meeting_bookings_tenant_isolation" ON "portal_parent_teacher_meeting_bookings"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_user_document_access_events_tenant_isolation" ON "portal_user_document_access_events"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_user_notification_preferences_tenant_isolation" ON "portal_user_notification_preferences"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

CREATE POLICY "portal_announcement_acknowledgements_tenant_isolation" ON "portal_announcement_acknowledgements"
    FOR ALL USING ("school_id" = current_setting('app.current_school_id')::UUID);

-- Grant permissions
GRANT USAGE ON SCHEMA public TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "portal_profile_correction_requests" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "portal_service_requests" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "portal_parent_teacher_meetings" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "portal_parent_teacher_meeting_slots" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "portal_parent_teacher_meeting_bookings" TO arclivo_app;
GRANT SELECT, INSERT ON "portal_user_document_access_events" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "portal_user_notification_preferences" TO arclivo_app;
GRANT SELECT, INSERT ON "portal_announcement_acknowledgements" TO arclivo_app;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO arclivo_app;
