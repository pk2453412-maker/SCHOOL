CREATE TABLE "hostel_staff_assignments" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "hostel_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "building_id" UUID,
  "floor_id" UUID,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "hostel_staff_assignments_0" ON "hostel_staff_assignments" ("school_id", "user_id", "active");

ALTER TABLE "hostel_staff_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_staff_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_hostel_staff_assignments" ON "hostel_staff_assignments"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON "hostel_staff_assignments" TO arclivo_app;

CREATE TABLE "hostel_workspace_records" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "hostel_id" UUID NOT NULL,
  "room_id" UUID,
  "student_id" UUID,
  "allocation_id" UUID,
  "kind" VARCHAR(32) NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
  "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  "confidential" BOOLEAN NOT NULL DEFAULT false,
  "independent_review" BOOLEAN NOT NULL DEFAULT false,
  "assigned_user_id" UUID,
  "due_at" TIMESTAMPTZ(3),
  "payload" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "hostel_workspace_records_0" ON "hostel_workspace_records" ("id", "school_id");

CREATE UNIQUE INDEX "hostel_workspace_records_1" ON "hostel_workspace_records" ("school_id", "idempotency_key");

CREATE INDEX "hostel_workspace_records_2" ON "hostel_workspace_records" ("school_id", "hostel_id", "kind", "status", "created_at");

CREATE INDEX "hostel_workspace_records_3" ON "hostel_workspace_records" ("school_id", "allocation_id", "kind");

ALTER TABLE "hostel_workspace_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_workspace_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_hostel_workspace_records" ON "hostel_workspace_records"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON "hostel_workspace_records" TO arclivo_app;

CREATE TABLE "hostel_workspace_events" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "record_id" UUID NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "action" VARCHAR(40) NOT NULL,
  "payload" JSONB NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "hostel_workspace_events_0" ON "hostel_workspace_events" ("school_id", "idempotency_key");

CREATE INDEX "hostel_workspace_events_1" ON "hostel_workspace_events" ("school_id", "record_id", "created_at");

ALTER TABLE "hostel_workspace_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_workspace_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_hostel_workspace_events" ON "hostel_workspace_events"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT ON "hostel_workspace_events" TO arclivo_app;

CREATE TABLE "hostel_session_observations" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "hostel_id" UUID NOT NULL,
  "allocation_id" UUID NOT NULL,
  "attendance_date" DATE NOT NULL,
  "session" VARCHAR(24) NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "remarks" VARCHAR(240) NOT NULL DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 1,
  "locked" BOOLEAN NOT NULL DEFAULT false,
  "actor_user_id" UUID NOT NULL,
  "updated_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "hostel_session_observations_0" ON "hostel_session_observations" ("school_id", "allocation_id", "attendance_date", "session");

CREATE INDEX "hostel_session_observations_1" ON "hostel_session_observations" ("school_id", "hostel_id", "attendance_date", "session");

ALTER TABLE "hostel_session_observations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hostel_session_observations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_hostel_session_observations" ON "hostel_session_observations"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON "hostel_session_observations" TO arclivo_app;

ALTER TABLE "hostel_staff_assignments" ADD CONSTRAINT "hostel_staff_assignments_hostel_fk" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "hostel_workspace_records" ADD CONSTRAINT "hostel_workspace_records_hostel_fk" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "hostel_session_observations" ADD CONSTRAINT "hostel_session_observations_hostel_fk" FOREIGN KEY ("hostel_id", "school_id") REFERENCES "hostels" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "hostel_workspace_events" ADD CONSTRAINT "hostel_workspace_events_record_fk" FOREIGN KEY ("record_id", "school_id") REFERENCES "hostel_workspace_records" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "hostel_session_observations" ADD CONSTRAINT "hostel_session_allocation_fk" FOREIGN KEY ("allocation_id", "school_id") REFERENCES "hostel_allocations" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
