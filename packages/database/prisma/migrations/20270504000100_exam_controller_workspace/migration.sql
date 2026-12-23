CREATE TABLE "examination_controller_records" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "examination_id" UUID,
  "academic_class_id" UUID,
  "subject_id" UUID,
  "room_id" UUID,
  "kind" VARCHAR(40) NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
  "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  "confidential" BOOLEAN NOT NULL DEFAULT false,
  "assigned_user_id" UUID,
  "due_at" TIMESTAMPTZ(3),
  "payload" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "exam_controller_records_0" ON "examination_controller_records" ("id", "school_id");
CREATE UNIQUE INDEX "exam_controller_records_1" ON "examination_controller_records" ("school_id", "idempotency_key");
CREATE INDEX "exam_controller_records_2" ON "examination_controller_records" ("school_id", "examination_id", "kind", "status", "created_at");
CREATE INDEX "exam_controller_records_3" ON "examination_controller_records" ("school_id", "branch_id", "kind");

ALTER TABLE "examination_controller_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "examination_controller_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_exam_controller_records" ON "examination_controller_records"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON "examination_controller_records" TO arclivo_app;

CREATE TABLE "examination_controller_events" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "record_id" UUID NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "action" VARCHAR(40) NOT NULL,
  "payload" JSONB NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "exam_controller_events_0" ON "examination_controller_events" ("school_id", "idempotency_key");
CREATE INDEX "exam_controller_events_1" ON "examination_controller_events" ("school_id", "record_id", "created_at");

ALTER TABLE "examination_controller_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "examination_controller_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_exam_controller_events" ON "examination_controller_events"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT ON "examination_controller_events" TO arclivo_app;

ALTER TABLE "examination_controller_events" ADD CONSTRAINT "exam_controller_events_record_fk"
FOREIGN KEY ("record_id", "school_id") REFERENCES "examination_controller_records" ("id", "school_id")
ON DELETE RESTRICT ON UPDATE CASCADE;
