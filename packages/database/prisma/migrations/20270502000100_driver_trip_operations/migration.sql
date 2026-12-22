
CREATE TABLE "driver_trip_records" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "trip_id" UUID NOT NULL,
  "record_key" VARCHAR(90) NOT NULL,
  "kind" VARCHAR(32) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "payload" JSONB NOT NULL,
  CONSTRAINT "driver_trip_records_trip_fk" FOREIGN KEY ("trip_id", "school_id")
    REFERENCES "transport_trips" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "driver_trip_records_scope_key"
  ON "driver_trip_records" ("school_id", "trip_id", "record_key");

ALTER TABLE "driver_trip_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "driver_trip_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_driver_trip_records" ON "driver_trip_records"
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

GRANT SELECT, INSERT ON "driver_trip_records" TO arclivo_app;
