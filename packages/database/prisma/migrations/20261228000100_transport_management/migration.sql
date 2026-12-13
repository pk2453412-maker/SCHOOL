CREATE TYPE "TransportVehicleType" AS ENUM ('BUS', 'VAN', 'CAR', 'OTHER');
CREATE TYPE "TransportFuelType" AS ENUM ('DIESEL', 'PETROL', 'CNG', 'ELECTRIC', 'OTHER');
CREATE TYPE "TransportVehicleStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED');
CREATE TYPE "TransportServiceMode" AS ENUM ('PICKUP', 'DROP', 'BOTH');
CREATE TYPE "TransportAllocationStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'COMPLETED');
CREATE TYPE "TransportTripStatus" AS ENUM ('SCHEDULED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'DELAYED', 'CANCELLED');
CREATE TYPE "TransportPassengerEventType" AS ENUM ('BOARDED', 'PICKUP_ABSENT', 'DROPPED', 'EXCEPTION');

CREATE TABLE "transport_vehicles" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "vehicle_no" VARCHAR(32) NOT NULL,
  "registration_no" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "vehicle_type" "TransportVehicleType" NOT NULL,
  "manufacturer" VARCHAR(80),
  "model" VARCHAR(80),
  "passenger_capacity" SMALLINT NOT NULL,
  "fuel_type" "TransportFuelType" NOT NULL,
  "odometer_km" INTEGER NOT NULL DEFAULT 0,
  "status" "TransportVehicleStatus" NOT NULL DEFAULT 'AVAILABLE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "transport_vehicles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_vehicles_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_vehicles_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_vehicles_capacity_check" CHECK ("passenger_capacity" > 0),
  CONSTRAINT "transport_vehicles_odometer_check" CHECK ("odometer_km" >= 0)
);
CREATE UNIQUE INDEX "transport_vehicles_id_school_id_key" ON "transport_vehicles"("id", "school_id");
CREATE UNIQUE INDEX "transport_vehicles_school_vehicle_no_key" ON "transport_vehicles"("school_id", "vehicle_no");
CREATE UNIQUE INDEX "transport_vehicles_school_registration_no_key" ON "transport_vehicles"("school_id", "registration_no");
CREATE INDEX "transport_vehicles_school_branch_status_idx" ON "transport_vehicles"("school_id", "branch_id", "status");

CREATE TABLE "transport_vehicle_documents" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "vehicle_id" UUID NOT NULL,
  "file_asset_id" UUID,
  "document_type" VARCHAR(40) NOT NULL,
  "document_number" VARCHAR(100),
  "issued_at" DATE,
  "expires_at" DATE,
  "verification_status" VARCHAR(24) NOT NULL DEFAULT 'UNVERIFIED',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_vehicle_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_vehicle_documents_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_vehicle_documents_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_vehicle_documents_file_school_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_vehicle_documents_dates_check" CHECK ("expires_at" IS NULL OR "issued_at" IS NULL OR "expires_at" >= "issued_at")
);
CREATE UNIQUE INDEX "transport_vehicle_documents_id_school_id_key" ON "transport_vehicle_documents"("id", "school_id");
CREATE INDEX "transport_vehicle_documents_school_vehicle_expiry_idx" ON "transport_vehicle_documents"("school_id", "vehicle_id", "expires_at");

CREATE TABLE "transport_routes" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "vehicle_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "version" SMALLINT NOT NULL DEFAULT 1,
  "service_days" INTEGER[] NOT NULL,
  "effective_from" DATE NOT NULL,
  "effective_until" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  "supersedes_route_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_routes_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_routes_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_routes_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_routes_supersedes_school_fkey" FOREIGN KEY ("supersedes_route_id", "school_id") REFERENCES "transport_routes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_routes_version_check" CHECK ("version" > 0),
  CONSTRAINT "transport_routes_days_check" CHECK (cardinality("service_days") BETWEEN 1 AND 7),
  CONSTRAINT "transport_routes_dates_check" CHECK ("effective_until" IS NULL OR "effective_until" >= "effective_from")
);
CREATE UNIQUE INDEX "transport_routes_id_school_id_key" ON "transport_routes"("id", "school_id");
CREATE UNIQUE INDEX "transport_routes_school_code_version_key" ON "transport_routes"("school_id", "code", "version");
CREATE INDEX "transport_routes_school_branch_active_from_idx" ON "transport_routes"("school_id", "branch_id", "is_active", "effective_from");

CREATE TABLE "transport_stops" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "latitude" DECIMAL(9,6),
  "longitude" DECIMAL(9,6),
  "location_note" VARCHAR(240),
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_stops_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_stops_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_stops_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_stops_latitude_check" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90),
  CONSTRAINT "transport_stops_longitude_check" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180)
);
CREATE UNIQUE INDEX "transport_stops_id_school_id_key" ON "transport_stops"("id", "school_id");
CREATE UNIQUE INDEX "transport_stops_school_code_key" ON "transport_stops"("school_id", "code");
CREATE INDEX "transport_stops_school_branch_active_idx" ON "transport_stops"("school_id", "branch_id", "is_active");

CREATE TABLE "transport_route_stops" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "route_id" UUID NOT NULL,
  "stop_id" UUID NOT NULL,
  "stop_order" SMALLINT NOT NULL,
  "pickup_time" VARCHAR(5),
  "drop_time" VARCHAR(5),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "transport_route_stops_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_route_stops_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_route_stops_route_school_fkey" FOREIGN KEY ("route_id", "school_id") REFERENCES "transport_routes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_route_stops_stop_school_fkey" FOREIGN KEY ("stop_id", "school_id") REFERENCES "transport_stops"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_route_stops_order_check" CHECK ("stop_order" > 0),
  CONSTRAINT "transport_route_stops_pickup_time_check" CHECK ("pickup_time" IS NULL OR "pickup_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT "transport_route_stops_drop_time_check" CHECK ("drop_time" IS NULL OR "drop_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);
CREATE UNIQUE INDEX "transport_route_stops_id_school_id_key" ON "transport_route_stops"("id", "school_id");
CREATE UNIQUE INDEX "transport_route_stops_school_route_order_key" ON "transport_route_stops"("school_id", "route_id", "stop_order");
CREATE UNIQUE INDEX "transport_route_stops_school_route_stop_key" ON "transport_route_stops"("school_id", "route_id", "stop_id");
CREATE INDEX "transport_route_stops_school_route_order_idx" ON "transport_route_stops"("school_id", "route_id", "stop_order");

CREATE TABLE "student_transport_allocations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "student_id" UUID NOT NULL,
  "academic_session_id" UUID NOT NULL,
  "route_id" UUID NOT NULL,
  "pickup_route_stop_id" UUID,
  "drop_route_stop_id" UUID,
  "service_mode" "TransportServiceMode" NOT NULL,
  "status" "TransportAllocationStatus" NOT NULL DEFAULT 'ACTIVE',
  "effective_from" DATE NOT NULL,
  "effective_until" DATE,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by_user_id" UUID NOT NULL,
  CONSTRAINT "student_transport_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_transport_allocations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_session_school_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_route_school_fkey" FOREIGN KEY ("route_id", "school_id") REFERENCES "transport_routes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_pickup_stop_school_fkey" FOREIGN KEY ("pickup_route_stop_id", "school_id") REFERENCES "transport_route_stops"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_drop_stop_school_fkey" FOREIGN KEY ("drop_route_stop_id", "school_id") REFERENCES "transport_route_stops"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_transport_allocations_dates_check" CHECK ("effective_until" IS NULL OR "effective_until" >= "effective_from"),
  CONSTRAINT "student_transport_allocations_service_stops_check" CHECK (("service_mode" = 'PICKUP' AND "pickup_route_stop_id" IS NOT NULL AND "drop_route_stop_id" IS NULL) OR ("service_mode" = 'DROP' AND "pickup_route_stop_id" IS NULL AND "drop_route_stop_id" IS NOT NULL) OR ("service_mode" = 'BOTH' AND "pickup_route_stop_id" IS NOT NULL AND "drop_route_stop_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "student_transport_allocations_id_school_id_key" ON "student_transport_allocations"("id", "school_id");
CREATE UNIQUE INDEX "student_transport_allocations_school_idempotency_key" ON "student_transport_allocations"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "student_transport_allocations_one_active_student_session" ON "student_transport_allocations"("school_id", "student_id", "academic_session_id") WHERE "status" = 'ACTIVE';
CREATE INDEX "student_transport_allocations_school_branch_route_status_dates_idx" ON "student_transport_allocations"("school_id", "branch_id", "route_id", "status", "effective_from", "effective_until");
CREATE INDEX "student_transport_allocations_school_student_session_status_idx" ON "student_transport_allocations"("school_id", "student_id", "academic_session_id", "status");

CREATE TABLE "transport_trips" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "route_id" UUID NOT NULL,
  "vehicle_id" UUID NOT NULL,
  "driver_employee_id" UUID,
  "attendant_employee_id" UUID,
  "trip_date" DATE NOT NULL,
  "direction" VARCHAR(8) NOT NULL,
  "scheduled_depart_at" TIMESTAMPTZ(3) NOT NULL,
  "actual_depart_at" TIMESTAMPTZ(3),
  "actual_arrive_at" TIMESTAMPTZ(3),
  "status" "TransportTripStatus" NOT NULL DEFAULT 'SCHEDULED',
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by_user_id" UUID NOT NULL,
  CONSTRAINT "transport_trips_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_trips_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trips_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trips_route_school_fkey" FOREIGN KEY ("route_id", "school_id") REFERENCES "transport_routes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trips_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trips_driver_school_fkey" FOREIGN KEY ("driver_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trips_attendant_school_fkey" FOREIGN KEY ("attendant_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trips_direction_check" CHECK ("direction" IN ('PICKUP', 'DROP')),
  CONSTRAINT "transport_trips_actual_times_check" CHECK ("actual_arrive_at" IS NULL OR "actual_depart_at" IS NOT NULL)
);
CREATE UNIQUE INDEX "transport_trips_id_school_id_key" ON "transport_trips"("id", "school_id");
CREATE UNIQUE INDEX "transport_trips_school_idempotency_key" ON "transport_trips"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "transport_trips_school_route_date_direction_key" ON "transport_trips"("school_id", "route_id", "trip_date", "direction");
CREATE INDEX "transport_trips_school_branch_date_status_idx" ON "transport_trips"("school_id", "branch_id", "trip_date", "status");

CREATE TABLE "transport_trip_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "trip_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "route_stop_id" UUID NOT NULL,
  "event_type" "TransportPassengerEventType" NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reason" VARCHAR(300),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  CONSTRAINT "transport_trip_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_trip_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_events_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_events_trip_school_fkey" FOREIGN KEY ("trip_id", "school_id") REFERENCES "transport_trips"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_events_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_events_stop_school_fkey" FOREIGN KEY ("route_stop_id", "school_id") REFERENCES "transport_route_stops"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_trip_events_exception_reason_check" CHECK ("event_type" <> 'EXCEPTION' OR NULLIF(trim("reason"), '') IS NOT NULL)
);
CREATE UNIQUE INDEX "transport_trip_events_id_school_id_key" ON "transport_trip_events"("id", "school_id");
CREATE UNIQUE INDEX "transport_trip_events_school_idempotency_key" ON "transport_trip_events"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "transport_trip_events_one_kind_per_student_trip" ON "transport_trip_events"("school_id", "trip_id", "student_id", "event_type");
CREATE INDEX "transport_trip_events_school_trip_time_idx" ON "transport_trip_events"("school_id", "trip_id", "occurred_at");

CREATE TABLE "vehicle_location_events" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "vehicle_id" UUID NOT NULL,
  "device_id" VARCHAR(100) NOT NULL,
  "recorded_at" TIMESTAMPTZ(3) NOT NULL,
  "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "latitude" DECIMAL(9,6) NOT NULL,
  "longitude" DECIMAL(9,6) NOT NULL,
  "nonce_hash" VARCHAR(64) NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "vehicle_location_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vehicle_location_events_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_location_events_vehicle_school_fkey" FOREIGN KEY ("vehicle_id", "school_id") REFERENCES "transport_vehicles"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_location_events_latitude_check" CHECK ("latitude" BETWEEN -90 AND 90),
  CONSTRAINT "vehicle_location_events_longitude_check" CHECK ("longitude" BETWEEN -180 AND 180),
  CONSTRAINT "vehicle_location_events_expiry_check" CHECK ("expires_at" > "recorded_at")
);
CREATE UNIQUE INDEX "vehicle_location_events_id_school_id_key" ON "vehicle_location_events"("id", "school_id");
CREATE UNIQUE INDEX "vehicle_location_events_device_nonce_key" ON "vehicle_location_events"("school_id", "device_id", "nonce_hash");
CREATE INDEX "vehicle_location_events_vehicle_recorded_at_idx" ON "vehicle_location_events"("school_id", "vehicle_id", "recorded_at");

CREATE OR REPLACE FUNCTION "prevent_transport_trip_event_delete"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Transport trip event history cannot be hard-deleted.';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "trg_preserve_transport_trip_events" BEFORE DELETE ON "transport_trip_events"
  FOR EACH ROW EXECUTE FUNCTION "prevent_transport_trip_event_delete"();

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'transport_vehicles', 'transport_vehicle_documents', 'transport_routes',
    'transport_stops', 'transport_route_stops', 'student_transport_allocations',
    'transport_trips', 'transport_trip_events', 'vehicle_location_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON %I USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', 'tenant_scope_' || table_name, table_name);
  END LOOP;
END $$;
