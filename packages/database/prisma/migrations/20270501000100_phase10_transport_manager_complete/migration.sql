-- Phase 10/15: Complete Transport Manager Mobile & Portal Persistence Schema

-- 1. Extend existing enums safely (additive, backward-compatible)
ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'TRANSPORT';

ALTER TYPE "TransportVehicleStatus" ADD VALUE IF NOT EXISTS 'ON_TRIP';
ALTER TYPE "TransportVehicleStatus" ADD VALUE IF NOT EXISTS 'BREAKDOWN';
ALTER TYPE "TransportVehicleStatus" ADD VALUE IF NOT EXISTS 'TEMPORARILY_UNAVAILABLE';

ALTER TYPE "TransportAllocationStatus" ADD VALUE IF NOT EXISTS 'SUSPENDED';

ALTER TYPE "TransportTripStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "TransportTripStatus" ADD VALUE IF NOT EXISTS 'AWAITING_READINESS';
ALTER TYPE "TransportTripStatus" ADD VALUE IF NOT EXISTS 'TEMPORARILY_STOPPED';
ALTER TYPE "TransportTripStatus" ADD VALUE IF NOT EXISTS 'ASSISTANCE_REQUIRED';

ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'NOT_TRAVELLING';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'PICKUP_CHANGED';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'ARRIVED_AT_SCHOOL';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'SCHOOL_BOARDED';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'AWAITING_HANDOVER';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'HANDED_OVER';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'GUARDIAN_UNAVAILABLE';
ALTER TYPE "TransportPassengerEventType" ADD VALUE IF NOT EXISTS 'RETURNED_TO_SCHOOL';

-- 2. Extend existing transport tables with backward-compatible columns
ALTER TABLE "transport_vehicles"
  ADD COLUMN IF NOT EXISTS "manufacturing_year" SMALLINT,
  ADD COLUMN IF NOT EXISTS "ownership_type" VARCHAR(32) NOT NULL DEFAULT 'SCHOOL_OWNED',
  ADD COLUMN IF NOT EXISTS "approved_student_capacity" SMALLINT,
  ADD COLUMN IF NOT EXISTS "gps_device_ref" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "purchase_date" DATE,
  ADD COLUMN IF NOT EXISTS "photo_file_asset_id" UUID,
  ADD COLUMN IF NOT EXISTS "assigned_driver_employee_id" UUID,
  ADD COLUMN IF NOT EXISTS "assigned_conductor_employee_id" UUID,
  ADD COLUMN IF NOT EXISTS "remarks" VARCHAR(500);

ALTER TABLE "transport_vehicle_documents"
  ADD COLUMN IF NOT EXISTS "issuing_authority" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "version" SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "supersedes_document_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_by_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "remarks" VARCHAR(400),
  ADD COLUMN IF NOT EXISTS "reminder_days" INTEGER[] NOT NULL DEFAULT ARRAY[30, 15, 7, 1]::INTEGER[];

ALTER TABLE "transport_routes"
  ADD COLUMN IF NOT EXISTS "route_type" VARCHAR(32) NOT NULL DEFAULT 'BOTH',
  ADD COLUMN IF NOT EXISTS "academic_session_id" UUID,
  ADD COLUMN IF NOT EXISTS "start_location" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "destination_location" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "estimated_distance_km" DECIMAL(7,2),
  ADD COLUMN IF NOT EXISTS "estimated_duration_min" SMALLINT,
  ADD COLUMN IF NOT EXISTS "departure_time" VARCHAR(5),
  ADD COLUMN IF NOT EXISTS "expected_arrival_time" VARCHAR(5),
  ADD COLUMN IF NOT EXISTS "assigned_driver_employee_id" UUID,
  ADD COLUMN IF NOT EXISTS "assigned_conductor_employee_id" UUID,
  ADD COLUMN IF NOT EXISTS "route_capacity" SMALLINT,
  ADD COLUMN IF NOT EXISTS "fee_category_code" VARCHAR(48),
  ADD COLUMN IF NOT EXISTS "publish_status" VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
  ADD COLUMN IF NOT EXISTS "is_diverted" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "diversion_note" VARCHAR(400);

ALTER TABLE "transport_stops"
  ADD COLUMN IF NOT EXISTS "landmark" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "locality" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "address" VARCHAR(300),
  ADD COLUMN IF NOT EXISTS "fee_category_code" VARCHAR(48);

ALTER TABLE "transport_route_stops"
  ADD COLUMN IF NOT EXISTS "waiting_minutes" SMALLINT NOT NULL DEFAULT 2;

ALTER TABLE "student_transport_allocations"
  ADD COLUMN IF NOT EXISTS "fee_category_code" VARCHAR(48),
  ADD COLUMN IF NOT EXISTS "pickup_instructions" VARCHAR(400),
  ADD COLUMN IF NOT EXISTS "suspended_from" DATE,
  ADD COLUMN IF NOT EXISTS "suspended_until" DATE,
  ADD COLUMN IF NOT EXISTS "remarks" VARCHAR(400);

ALTER TABLE "transport_trips"
  ADD COLUMN IF NOT EXISTS "trip_number" VARCHAR(48),
  ADD COLUMN IF NOT EXISTS "academic_session_id" UUID,
  ADD COLUMN IF NOT EXISTS "trip_category" VARCHAR(32) NOT NULL DEFAULT 'MORNING_PICKUP',
  ADD COLUMN IF NOT EXISTS "expected_complete_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "delay_minutes" SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "delay_reason" VARCHAR(240),
  ADD COLUMN IF NOT EXISTS "instructions" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "school_event_id" UUID,
  ADD COLUMN IF NOT EXISTS "reconciled_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "reconciled_by_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "final_clearance_confirmed" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "transport_trip_events"
  ADD COLUMN IF NOT EXISTS "source_method" VARCHAR(24) NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS "recipient_name" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "recipient_relation" VARCHAR(60),
  ADD COLUMN IF NOT EXISTS "verification_method" VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "handover_file_asset_id" UUID;

ALTER TABLE "vehicle_location_events"
  ADD COLUMN IF NOT EXISTS "speed_kph" DECIMAL(6,2),
  ADD COLUMN IF NOT EXISTS "heading_deg" SMALLINT,
  ADD COLUMN IF NOT EXISTS "provider_name" VARCHAR(48);

-- 3. New Phase 10 transport persistence tables
CREATE TABLE "transport_pre_trip_checklists" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "trip_id" UUID NOT NULL,
  "vehicle_id" UUID NOT NULL,
  "inspector_employee_id" UUID,
  "inspector_user_id" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
  "items_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "mandatory_passed" BOOLEAN NOT NULL DEFAULT false,
  "photo_file_asset_id" UUID,
  "clearance_remarks" VARCHAR(500),
  "cleared_by_user_id" UUID,
  "cleared_at" TIMESTAMPTZ(3),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_pre_trip_checklists_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_pre_trip_checklists_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_pre_trip_checklists_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_pre_trip_checklists_trip_school_fkey" FOREIGN KEY ("trip_id", "school_id") REFERENCES "transport_trips"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_pre_trip_checklists_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_pre_trip_checklists_id_school_id_key" ON "transport_pre_trip_checklists"("id", "school_id");
CREATE UNIQUE INDEX "transport_pre_trip_checklists_school_idempotency_key" ON "transport_pre_trip_checklists"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "transport_pre_trip_checklists_school_trip_key" ON "transport_pre_trip_checklists"("school_id", "trip_id");
CREATE INDEX "transport_pre_trip_checklists_school_branch_status_idx" ON "transport_pre_trip_checklists"("school_id", "branch_id", "status");

CREATE TABLE "transport_trip_stop_progress" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "trip_id" UUID NOT NULL,
  "route_stop_id" UUID NOT NULL,
  "scheduled_time" VARCHAR(5),
  "estimated_arrive_at" TIMESTAMPTZ(3),
  "actual_arrive_at" TIMESTAMPTZ(3),
  "actual_depart_at" TIMESTAMPTZ(3),
  "delay_minutes" SMALLINT NOT NULL DEFAULT 0,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "note" VARCHAR(300),
  "updated_by_user_id" UUID,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_trip_stop_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_trip_stop_progress_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_stop_progress_trip_school_fkey" FOREIGN KEY ("trip_id", "school_id") REFERENCES "transport_trips"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_stop_progress_stop_school_fkey" FOREIGN KEY ("route_stop_id", "school_id") REFERENCES "transport_route_stops"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_trip_stop_progress_id_school_id_key" ON "transport_trip_stop_progress"("id", "school_id");
CREATE UNIQUE INDEX "transport_trip_stop_progress_school_trip_stop_key" ON "transport_trip_stop_progress"("school_id", "trip_id", "route_stop_id");
CREATE INDEX "transport_trip_stop_progress_school_trip_status_idx" ON "transport_trip_stop_progress"("school_id", "trip_id", "status");

CREATE TABLE "transport_fuel_logs" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "vehicle_id" UUID NOT NULL,
  "driver_employee_id" UUID,
  "fuel_type" "TransportFuelType" NOT NULL,
  "fuel_date" TIMESTAMPTZ(3) NOT NULL,
  "fuel_station" VARCHAR(160) NOT NULL,
  "quantity_litres" DECIMAL(9,2) NOT NULL,
  "price_per_unit" DECIMAL(9,2) NOT NULL,
  "total_amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "previous_odometer_km" INTEGER,
  "current_odometer_km" INTEGER,
  "is_full_tank" BOOLEAN NOT NULL DEFAULT true,
  "is_partial_refuel" BOOLEAN NOT NULL DEFAULT false,
  "odometer_corrected" BOOLEAN NOT NULL DEFAULT false,
  "distance_km" INTEGER,
  "fuel_efficiency_km_per_litre" DECIMAL(7,2),
  "cost_per_km_minor" BIGINT,
  "calculation_status" VARCHAR(40) NOT NULL DEFAULT 'MISSING_ODOMETER',
  "payment_method" VARCHAR(32),
  "receipt_file_asset_id" UUID,
  "anomaly_flag" BOOLEAN NOT NULL DEFAULT false,
  "anomaly_reason" VARCHAR(300),
  "approval_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "linked_expense_id" UUID,
  "submitted_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "remarks" VARCHAR(400),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_fuel_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_fuel_logs_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_fuel_logs_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_fuel_logs_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_fuel_logs_qty_pos" CHECK ("quantity_litres" > 0),
  CONSTRAINT "transport_fuel_logs_total_nonneg" CHECK ("total_amount_minor" >= 0)
);
CREATE UNIQUE INDEX "transport_fuel_logs_id_school_id_key" ON "transport_fuel_logs"("id", "school_id");
CREATE UNIQUE INDEX "transport_fuel_logs_school_idempotency_key" ON "transport_fuel_logs"("school_id", "idempotency_key");
CREATE INDEX "transport_fuel_logs_school_branch_vehicle_date_idx" ON "transport_fuel_logs"("school_id", "branch_id", "vehicle_id", "fuel_date");

CREATE TABLE "transport_maintenance_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "vehicle_id" UUID NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "reported_issue" VARCHAR(500) NOT NULL,
  "maintenance_date" DATE NOT NULL,
  "odometer_km" INTEGER,
  "service_provider" VARCHAR(160),
  "expected_cost_minor" BIGINT,
  "actual_cost_minor" BIGINT,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "scheduled_service_date" DATE,
  "completed_at" TIMESTAMPTZ(3),
  "next_service_date" DATE,
  "next_service_odometer_km" INTEGER,
  "invoice_file_asset_id" UUID,
  "responsible_employee_id" UUID,
  "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
  "clearance_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "cleared_by_user_id" UUID,
  "cleared_at" TIMESTAMPTZ(3),
  "vehicle_restored_after_clearance" BOOLEAN NOT NULL DEFAULT false,
  "linked_expense_id" UUID,
  "remarks" VARCHAR(500),
  "created_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_maintenance_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_maintenance_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_maintenance_records_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_maintenance_records_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_maintenance_records_id_school_id_key" ON "transport_maintenance_records"("id", "school_id");
CREATE UNIQUE INDEX "transport_maintenance_records_school_idempotency_key" ON "transport_maintenance_records"("school_id", "idempotency_key");
CREATE INDEX "transport_maintenance_records_school_branch_vehicle_status_idx" ON "transport_maintenance_records"("school_id", "branch_id", "vehicle_id", "status");

CREATE TABLE "transport_expense_entries" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "expense_number" VARCHAR(48) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "vehicle_id" UUID,
  "route_id" UUID,
  "expense_date" DATE NOT NULL,
  "vendor_name" VARCHAR(160) NOT NULL,
  "amount_minor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "payment_reference" VARCHAR(100),
  "invoice_number" VARCHAR(80),
  "receipt_file_asset_id" UUID,
  "description" VARCHAR(500) NOT NULL,
  "approval_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL',
  "linked_expense_record_id" UUID,
  "submitted_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_expense_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_expense_entries_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_expense_entries_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_expense_entries_amount_pos" CHECK ("amount_minor" > 0)
);
CREATE UNIQUE INDEX "transport_expense_entries_id_school_id_key" ON "transport_expense_entries"("id", "school_id");
CREATE UNIQUE INDEX "transport_expense_entries_school_number_key" ON "transport_expense_entries"("school_id", "expense_number");
CREATE UNIQUE INDEX "transport_expense_entries_school_idempotency_key" ON "transport_expense_entries"("school_id", "idempotency_key");
CREATE INDEX "transport_expense_entries_school_branch_status_date_idx" ON "transport_expense_entries"("school_id", "branch_id", "approval_status", "expense_date");

CREATE TABLE "transport_assignment_changes" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "trip_id" UUID,
  "route_id" UUID,
  "change_type" VARCHAR(32) NOT NULL,
  "reason_code" VARCHAR(40) NOT NULL,
  "original_vehicle_id" UUID,
  "replacement_vehicle_id" UUID,
  "original_employee_id" UUID,
  "replacement_employee_id" UUID,
  "effective_date" DATE NOT NULL,
  "end_date" DATE,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "acknowledged_by_user_id" UUID,
  "acknowledged_at" TIMESTAMPTZ(3),
  "approved_by_user_id" UUID,
  "remarks" VARCHAR(400),
  "created_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_assignment_changes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_assignment_changes_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_assignment_changes_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_assignment_changes_id_school_id_key" ON "transport_assignment_changes"("id", "school_id");
CREATE UNIQUE INDEX "transport_assignment_changes_school_idempotency_key" ON "transport_assignment_changes"("school_id", "idempotency_key");
CREATE INDEX "transport_assignment_changes_school_branch_type_status_idx" ON "transport_assignment_changes"("school_id", "branch_id", "change_type", "status");

CREATE TABLE "transport_emergency_alerts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "trip_id" UUID,
  "vehicle_id" UUID,
  "route_id" UUID,
  "category" VARCHAR(40) NOT NULL,
  "severity" VARCHAR(24) NOT NULL DEFAULT 'CRITICAL',
  "status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  "title" VARCHAR(160) NOT NULL,
  "description" VARCHAR(600) NOT NULL,
  "last_confirmed_latitude" DECIMAL(9,6),
  "last_confirmed_longitude" DECIMAL(9,6),
  "last_location_at" TIMESTAMPTZ(3),
  "affected_passenger_count" SMALLINT,
  "assigned_employee_id" UUID,
  "acknowledged_by_user_id" UUID,
  "acknowledged_at" TIMESTAMPTZ(3),
  "resolved_by_user_id" UUID,
  "resolved_at" TIMESTAMPTZ(3),
  "timeline_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "reported_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_emergency_alerts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_emergency_alerts_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_emergency_alerts_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_emergency_alerts_id_school_id_key" ON "transport_emergency_alerts"("id", "school_id");
CREATE UNIQUE INDEX "transport_emergency_alerts_school_idempotency_key" ON "transport_emergency_alerts"("school_id", "idempotency_key");
CREATE INDEX "transport_emergency_alerts_school_branch_status_created_idx" ON "transport_emergency_alerts"("school_id", "branch_id", "status", "created_at");

CREATE TABLE "transport_incident_reports" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "incident_number" VARCHAR(48) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL,
  "vehicle_id" UUID,
  "driver_employee_id" UUID,
  "conductor_employee_id" UUID,
  "route_id" UUID,
  "trip_id" UUID,
  "location_text" VARCHAR(240) NOT NULL,
  "description" VARCHAR(1000) NOT NULL,
  "affected_summary" VARCHAR(400),
  "immediate_actions" VARCHAR(600),
  "attachment_file_asset_id" UUID,
  "investigating_employee_id" UUID,
  "follow_up_date" DATE,
  "resolution_notes" VARCHAR(600),
  "status" VARCHAR(24) NOT NULL DEFAULT 'REPORTED',
  "timeline_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "reported_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_incident_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_incident_reports_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_incident_reports_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_incident_reports_id_school_id_key" ON "transport_incident_reports"("id", "school_id");
CREATE UNIQUE INDEX "transport_incident_reports_school_number_key" ON "transport_incident_reports"("school_id", "incident_number");
CREATE UNIQUE INDEX "transport_incident_reports_school_idempotency_key" ON "transport_incident_reports"("school_id", "idempotency_key");
CREATE INDEX "transport_incident_reports_school_branch_status_occurred_idx" ON "transport_incident_reports"("school_id", "branch_id", "status", "occurred_at");

CREATE TABLE "transport_complaint_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "complaint_number" VARCHAR(48) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "priority" VARCHAR(24) NOT NULL DEFAULT 'NORMAL',
  "student_id" UUID,
  "parent_user_id" UUID,
  "vehicle_id" UUID,
  "route_id" UUID,
  "assigned_employee_id" UUID,
  "title" VARCHAR(160) NOT NULL,
  "description" VARCHAR(800) NOT NULL,
  "supporting_file_asset_id" UUID,
  "response_deadline" TIMESTAMPTZ(3),
  "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "resolution_remarks" VARCHAR(500),
  "parent_feedback" VARCHAR(400),
  "portal_service_request_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_complaint_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_complaint_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_complaint_records_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_complaint_records_id_school_id_key" ON "transport_complaint_records"("id", "school_id");
CREATE UNIQUE INDEX "transport_complaint_records_school_number_key" ON "transport_complaint_records"("school_id", "complaint_number");
CREATE UNIQUE INDEX "transport_complaint_records_school_idempotency_key" ON "transport_complaint_records"("school_id", "idempotency_key");
CREATE INDEX "transport_complaint_records_school_branch_status_priority_idx" ON "transport_complaint_records"("school_id", "branch_id", "status", "priority");

CREATE TABLE "transport_request_records" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "request_number" VARCHAR(48) NOT NULL,
  "category" VARCHAR(48) NOT NULL,
  "student_id" UUID NOT NULL,
  "parent_user_id" UUID,
  "existing_allocation_id" UUID,
  "requested_route_id" UUID,
  "requested_pickup_stop_id" UUID,
  "requested_drop_stop_id" UUID,
  "effective_date" DATE,
  "reason" VARCHAR(500) NOT NULL,
  "fee_impact_minor" BIGINT,
  "supporting_file_asset_id" UUID,
  "status" VARCHAR(24) NOT NULL DEFAULT 'SUBMITTED',
  "assigned_employee_id" UUID,
  "reviewed_by_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(3),
  "decision_notes" VARCHAR(500),
  "decision_history_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "portal_service_request_id" UUID,
  "created_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_request_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_request_records_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_request_records_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_request_records_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_request_records_id_school_id_key" ON "transport_request_records"("id", "school_id");
CREATE UNIQUE INDEX "transport_request_records_school_number_key" ON "transport_request_records"("school_id", "request_number");
CREATE UNIQUE INDEX "transport_request_records_school_idempotency_key" ON "transport_request_records"("school_id", "idempotency_key");
CREATE INDEX "transport_request_records_school_branch_status_cat_idx" ON "transport_request_records"("school_id", "branch_id", "status", "category");

CREATE TABLE "transport_employee_verifications" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "employee_id" UUID NOT NULL,
  "staff_role" VARCHAR(24) NOT NULL,
  "licence_number" VARCHAR(64),
  "licence_category" VARCHAR(40),
  "licence_expires_at" DATE,
  "identity_verification_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "school_verification_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "medical_fitness_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "medical_expires_at" DATE,
  "training_completed" BOOLEAN NOT NULL DEFAULT false,
  "training_completed_at" DATE,
  "duty_schedule_label" VARCHAR(120),
  "operational_notes" VARCHAR(400),
  "document_file_asset_id" UUID,
  "verified_by_user_id" UUID,
  "verified_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_employee_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_employee_verifications_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_employee_verifications_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_employee_verifications_emp_school_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "transport_employee_verifications_id_school_id_key" ON "transport_employee_verifications"("id", "school_id");
CREATE UNIQUE INDEX "transport_employee_verifications_school_emp_role_key" ON "transport_employee_verifications"("school_id", "employee_id", "staff_role");
CREATE INDEX "transport_employee_verifications_school_branch_role_exp_idx" ON "transport_employee_verifications"("school_id", "branch_id", "staff_role", "licence_expires_at");

-- 4. Enable strict multi-tenant RLS on all new transport tables
DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'transport_pre_trip_checklists',
    'transport_trip_stop_progress',
    'transport_fuel_logs',
    'transport_maintenance_records',
    'transport_expense_entries',
    'transport_assignment_changes',
    'transport_emergency_alerts',
    'transport_incident_reports',
    'transport_complaint_records',
    'transport_request_records',
    'transport_employee_verifications'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON %I USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', 'tenant_scope_' || table_name, table_name);
  END LOOP;
END $$;

-- 5. Grant runtime DML privileges to restricted application role arclivo_app
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_app') THEN
    GRANT SELECT, INSERT, UPDATE ON
      "transport_pre_trip_checklists",
      "transport_trip_stop_progress",
      "transport_fuel_logs",
      "transport_maintenance_records",
      "transport_expense_entries",
      "transport_assignment_changes",
      "transport_emergency_alerts",
      "transport_incident_reports",
      "transport_complaint_records",
      "transport_request_records",
      "transport_employee_verifications"
    TO arclivo_app;
  END IF;
END $$;

-- 6. Sync implemented transport permissions in database catalog for existing deployments
UPDATE "permissions"
SET "status" = 'IMPLEMENTED'
WHERE "key" IN (
  'transport.manage_drivers',
  'transport.manage_maintenance',
  'transport.manage_fuel',
  'transport.track',
  'transport.export'
);
