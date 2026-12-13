CREATE TYPE "HostelOperationalStatus" AS ENUM ('ACTIVE', 'CLOSED', 'UNDER_MAINTENANCE');
CREATE TYPE "HostelBedStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE');
CREATE TYPE "HostelAllocationStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE "HostelLeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "HostelAttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'ON_LEAVE', 'UNKNOWN');
CREATE TYPE "HostelGatePassStatus" AS ENUM ('APPROVED', 'RELEASED', 'RETURNED', 'EXPIRED', 'CANCELLED');

CREATE UNIQUE INDEX "student_guardian_relationships_id_school_id_key"
  ON "student_guardian_relationships"("id", "school_id");

CREATE TABLE "hostels" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "accommodation_category" VARCHAR(32) NOT NULL DEFAULT 'GENERAL',
  "gender_policy" VARCHAR(16) NOT NULL DEFAULT 'MIXED',
  "approved_capacity" INTEGER NOT NULL,
  "status" "HostelOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "hostels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostels_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostels_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostels_capacity_check" CHECK ("approved_capacity" > 0),
  CONSTRAINT "hostels_gender_policy_check" CHECK ("gender_policy" IN ('BOYS', 'GIRLS', 'MIXED'))
);
CREATE UNIQUE INDEX "hostels_id_school_id_key" ON "hostels"("id", "school_id");
CREATE UNIQUE INDEX "hostels_school_code_key" ON "hostels"("school_id", "code");
CREATE INDEX "hostels_school_branch_status_idx" ON "hostels"("school_id", "branch_id", "status");

CREATE TABLE "hostel_buildings" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "hostel_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "status" "HostelOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hostel_buildings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_buildings_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_buildings_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_buildings_hostel_school_fkey" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hostel_buildings_id_school_id_key" ON "hostel_buildings"("id", "school_id");
CREATE UNIQUE INDEX "hostel_buildings_school_hostel_code_key" ON "hostel_buildings"("school_id", "hostel_id", "code");
CREATE INDEX "hostel_buildings_school_branch_hostel_status_idx" ON "hostel_buildings"("school_id", "branch_id", "hostel_id", "status");

CREATE TABLE "hostel_floors" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "hostel_id" UUID NOT NULL,
  "building_id" UUID NOT NULL,
  "name" VARCHAR(48) NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "status" "HostelOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hostel_floors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_floors_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_floors_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_floors_hostel_school_fkey" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_floors_building_school_fkey" FOREIGN KEY ("building_id", "school_id") REFERENCES "hostel_buildings"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hostel_floors_id_school_id_key" ON "hostel_floors"("id", "school_id");
CREATE UNIQUE INDEX "hostel_floors_school_building_name_key" ON "hostel_floors"("school_id", "building_id", "name");
CREATE INDEX "hostel_floors_school_branch_hostel_building_sort_idx" ON "hostel_floors"("school_id", "branch_id", "hostel_id", "building_id", "sort_order");

CREATE TABLE "hostel_rooms" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "hostel_id" UUID NOT NULL,
  "building_id" UUID NOT NULL,
  "floor_id" UUID,
  "building_name" VARCHAR(100) NOT NULL,
  "floor_name" VARCHAR(32),
  "room_number" VARCHAR(32) NOT NULL,
  "room_type" VARCHAR(32) NOT NULL DEFAULT 'STANDARD',
  "approved_occupancy" INTEGER NOT NULL,
  "facilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "status" "HostelOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "hostel_rooms_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_rooms_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_rooms_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_rooms_hostel_school_fkey" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_rooms_building_school_fkey" FOREIGN KEY ("building_id", "school_id") REFERENCES "hostel_buildings"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_rooms_floor_school_fkey" FOREIGN KEY ("floor_id", "school_id") REFERENCES "hostel_floors"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_rooms_occupancy_check" CHECK ("approved_occupancy" > 0)
);
CREATE UNIQUE INDEX "hostel_rooms_id_school_id_key" ON "hostel_rooms"("id", "school_id");
CREATE UNIQUE INDEX "hostel_rooms_school_hostel_room_key" ON "hostel_rooms"("school_id", "hostel_id", "room_number");
CREATE INDEX "hostel_rooms_school_branch_hostel_status_idx" ON "hostel_rooms"("school_id", "branch_id", "hostel_id", "status");

CREATE TABLE "hostel_beds" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "room_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "status" "HostelBedStatus" NOT NULL DEFAULT 'AVAILABLE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "hostel_beds_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_beds_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_beds_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_beds_room_school_fkey" FOREIGN KEY ("room_id", "school_id") REFERENCES "hostel_rooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hostel_beds_id_school_id_key" ON "hostel_beds"("id", "school_id");
CREATE UNIQUE INDEX "hostel_beds_school_room_code_key" ON "hostel_beds"("school_id", "room_id", "code");
CREATE INDEX "hostel_beds_school_branch_room_status_idx" ON "hostel_beds"("school_id", "branch_id", "room_id", "status");

CREATE TABLE "hostel_allocations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "hostel_id" UUID NOT NULL,
  "room_id" UUID NOT NULL,
  "bed_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "status" "HostelAllocationStatus" NOT NULL DEFAULT 'ACTIVE',
  "effective_from" DATE NOT NULL,
  "effective_until" DATE,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "allocated_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hostel_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_allocations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_hostel_school_fkey" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_room_school_fkey" FOREIGN KEY ("room_id", "school_id") REFERENCES "hostel_rooms"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_bed_school_fkey" FOREIGN KEY ("bed_id", "school_id") REFERENCES "hostel_beds"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_session_school_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_allocations_dates_check" CHECK ("effective_until" IS NULL OR "effective_until" >= "effective_from")
);
CREATE UNIQUE INDEX "hostel_allocations_id_school_id_key" ON "hostel_allocations"("id", "school_id");
CREATE UNIQUE INDEX "hostel_allocations_school_idempotency_key" ON "hostel_allocations"("school_id", "idempotency_key");
CREATE INDEX "hostel_allocations_school_branch_hostel_status_dates_idx" ON "hostel_allocations"("school_id", "branch_id", "hostel_id", "status", "effective_from", "effective_until");
CREATE INDEX "hostel_allocations_school_bed_status_dates_idx" ON "hostel_allocations"("school_id", "bed_id", "status", "effective_from", "effective_until");
CREATE INDEX "hostel_allocations_school_student_session_status_idx" ON "hostel_allocations"("school_id", "student_id", "academic_session_id", "status");

CREATE TABLE "hostel_attendance" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "hostel_id" UUID NOT NULL,
  "allocation_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "attendance_at" DATE NOT NULL,
  "status" "HostelAttendanceStatus" NOT NULL,
  "remarks" VARCHAR(240),
  "marked_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hostel_attendance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_attendance_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_attendance_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_attendance_hostel_school_fkey" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_attendance_allocation_school_fkey" FOREIGN KEY ("allocation_id", "school_id") REFERENCES "hostel_allocations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_attendance_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "hostel_attendance_id_school_id_key" ON "hostel_attendance"("id", "school_id");
CREATE UNIQUE INDEX "hostel_attendance_school_allocation_date_key" ON "hostel_attendance"("school_id", "allocation_id", "attendance_at");
CREATE INDEX "hostel_attendance_school_branch_hostel_date_status_idx" ON "hostel_attendance"("school_id", "branch_id", "hostel_id", "attendance_at", "status");

CREATE TABLE "hostel_leave_requests" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "allocation_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "guardian_relationship_id" UUID NOT NULL,
  "reason" VARCHAR(400) NOT NULL,
  "destination" VARCHAR(240) NOT NULL,
  "departure_at" TIMESTAMPTZ(3) NOT NULL,
  "return_by" TIMESTAMPTZ(3) NOT NULL,
  "status" "HostelLeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
  "guardian_authorized_at" TIMESTAMPTZ(3),
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "decision_reason" VARCHAR(400),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hostel_leave_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_leave_requests_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_leave_requests_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_leave_requests_allocation_school_fkey" FOREIGN KEY ("allocation_id", "school_id") REFERENCES "hostel_allocations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_leave_requests_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_leave_requests_guardian_school_fkey" FOREIGN KEY ("guardian_relationship_id", "school_id") REFERENCES "student_guardian_relationships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_leave_requests_dates_check" CHECK ("return_by" > "departure_at"),
  CONSTRAINT "hostel_leave_requests_approval_check" CHECK (("status" <> 'APPROVED') OR ("guardian_authorized_at" IS NOT NULL AND "approved_by_user_id" IS NOT NULL AND "approved_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "hostel_leave_requests_id_school_id_key" ON "hostel_leave_requests"("id", "school_id");
CREATE UNIQUE INDEX "hostel_leave_requests_school_idempotency_key" ON "hostel_leave_requests"("school_id", "idempotency_key");
CREATE INDEX "hostel_leave_requests_school_branch_student_status_departure_idx" ON "hostel_leave_requests"("school_id", "branch_id", "student_id", "status", "departure_at");

CREATE TABLE "hostel_gate_passes" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "leave_request_id" UUID NOT NULL,
  "pickup_guardian_relationship_id" UUID,
  "pass_number" VARCHAR(40) NOT NULL,
  "pickup_person_name" VARCHAR(120) NOT NULL,
  "purpose" VARCHAR(300) NOT NULL,
  "valid_until" TIMESTAMPTZ(3) NOT NULL,
  "status" "HostelGatePassStatus" NOT NULL DEFAULT 'APPROVED',
  "released_at" TIMESTAMPTZ(3),
  "released_by_user_id" UUID,
  "pickup_identity_verified_at" TIMESTAMPTZ(3),
  "returned_at" TIMESTAMPTZ(3),
  "returned_to_employee_id" UUID,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "hostel_gate_passes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "hostel_gate_passes_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_gate_passes_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_gate_passes_leave_school_fkey" FOREIGN KEY ("leave_request_id", "school_id") REFERENCES "hostel_leave_requests"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_gate_passes_pickup_guardian_school_fkey" FOREIGN KEY ("pickup_guardian_relationship_id", "school_id") REFERENCES "student_guardian_relationships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_gate_passes_return_employee_school_fkey" FOREIGN KEY ("returned_to_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "hostel_gate_passes_release_check" CHECK (("status" <> 'RELEASED') OR ("released_at" IS NOT NULL AND "released_by_user_id" IS NOT NULL AND "pickup_identity_verified_at" IS NOT NULL)),
  CONSTRAINT "hostel_gate_passes_return_check" CHECK (("status" <> 'RETURNED') OR ("returned_at" IS NOT NULL AND "returned_to_employee_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "hostel_gate_passes_id_school_id_key" ON "hostel_gate_passes"("id", "school_id");
CREATE UNIQUE INDEX "hostel_gate_passes_school_pass_number_key" ON "hostel_gate_passes"("school_id", "pass_number");
CREATE UNIQUE INDEX "hostel_gate_passes_school_idempotency_key" ON "hostel_gate_passes"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "hostel_gate_passes_school_leave_request_key" ON "hostel_gate_passes"("school_id", "leave_request_id");
CREATE INDEX "hostel_gate_passes_school_branch_status_expiry_idx" ON "hostel_gate_passes"("school_id", "branch_id", "status", "valid_until");

CREATE OR REPLACE FUNCTION "prevent_hostel_history_delete"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Hostel attendance, leave, and gate pass history cannot be hard-deleted.';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "trg_preserve_hostel_attendance" BEFORE DELETE ON "hostel_attendance" FOR EACH ROW EXECUTE FUNCTION "prevent_hostel_history_delete"();
CREATE TRIGGER "trg_preserve_hostel_leave_requests" BEFORE DELETE ON "hostel_leave_requests" FOR EACH ROW EXECUTE FUNCTION "prevent_hostel_history_delete"();
CREATE TRIGGER "trg_preserve_hostel_gate_passes" BEFORE DELETE ON "hostel_gate_passes" FOR EACH ROW EXECUTE FUNCTION "prevent_hostel_history_delete"();

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['hostels', 'hostel_buildings', 'hostel_floors', 'hostel_rooms', 'hostel_beds', 'hostel_allocations', 'hostel_attendance', 'hostel_leave_requests', 'hostel_gate_passes'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON %I USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', 'tenant_scope_' || table_name, table_name);
  END LOOP;
END $$;
