CREATE TABLE "inventory_manager_records" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "warehouse_id" UUID,
  "item_id" UUID,
  "asset_id" UUID,
  "kind" VARCHAR(40) NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
  "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  "confidential" BOOLEAN NOT NULL DEFAULT false,
  "payload" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "inventory_manager_records_0" ON "inventory_manager_records" ("id", "school_id");
CREATE UNIQUE INDEX "inventory_manager_records_1" ON "inventory_manager_records" ("school_id", "idempotency_key");
CREATE INDEX "inventory_manager_records_2" ON "inventory_manager_records" ("school_id", "warehouse_id", "kind", "status", "created_at");
CREATE INDEX "inventory_manager_records_3" ON "inventory_manager_records" ("school_id", "branch_id", "kind");

ALTER TABLE "inventory_manager_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_manager_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_inventory_manager_records" ON "inventory_manager_records"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON "inventory_manager_records" TO arclivo_app;

CREATE TABLE "inventory_manager_events" (
  "id" UUID PRIMARY KEY,
  "school_id" UUID NOT NULL,
  "record_id" UUID NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "action" VARCHAR(40) NOT NULL,
  "payload" JSONB NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "inventory_manager_events_0" ON "inventory_manager_events" ("school_id", "idempotency_key");
CREATE INDEX "inventory_manager_events_1" ON "inventory_manager_events" ("school_id", "record_id", "created_at");

ALTER TABLE "inventory_manager_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_manager_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_inventory_manager_events" ON "inventory_manager_events"
USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
GRANT SELECT, INSERT ON "inventory_manager_events" TO arclivo_app;

ALTER TABLE "inventory_manager_events" ADD CONSTRAINT "inventory_manager_events_record_fk"
FOREIGN KEY ("record_id", "school_id") REFERENCES "inventory_manager_records" ("id", "school_id")
ON DELETE RESTRICT ON UPDATE CASCADE;
