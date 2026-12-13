CREATE TYPE "InventoryItemStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'DISCONTINUED');
CREATE TYPE "InventoryTrackingType" AS ENUM ('CONSUMABLE', 'NON_CONSUMABLE');
CREATE TYPE "InventoryMovementType" AS ENUM ('OPENING_STOCK', 'PURCHASE_RECEIPT', 'STOCK_ISSUE', 'STOCK_RETURN', 'TRANSFER_OUT', 'TRANSFER_IN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGED', 'EXPIRED', 'PURCHASE_RETURN');
CREATE TYPE "InventoryTransferStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'DISPATCHED', 'RECEIVED', 'CANCELLED');
CREATE TYPE "InventoryReservationStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'RELEASED');
CREATE TYPE "InventoryStocktakeStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED', 'CANCELLED');

CREATE TABLE "inventory_categories" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "parent_id" UUID,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "status" "InventoryItemStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "inventory_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_categories_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_categories_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_categories_parent_school_fkey" FOREIGN KEY ("parent_id", "school_id") REFERENCES "inventory_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "inventory_categories_id_school_id_key" ON "inventory_categories"("id", "school_id");
CREATE UNIQUE INDEX "inventory_categories_school_code_key" ON "inventory_categories"("school_id", "code");
CREATE INDEX "inventory_categories_school_branch_status_idx" ON "inventory_categories"("school_id", "branch_id", "status");

CREATE TABLE "inventory_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "category_id" UUID,
  "sku" VARCHAR(64) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "description" VARCHAR(1000),
  "unit_code" VARCHAR(16) NOT NULL,
  "tracking_type" "InventoryTrackingType" NOT NULL,
  "reorder_level_milli" BIGINT NOT NULL DEFAULT 0,
  "batch_tracked" BOOLEAN NOT NULL DEFAULT false,
  "status" "InventoryItemStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_items_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_items_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_items_category_school_fkey" FOREIGN KEY ("category_id", "school_id") REFERENCES "inventory_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_items_reorder_check" CHECK ("reorder_level_milli" >= 0)
);
CREATE UNIQUE INDEX "inventory_items_id_school_id_key" ON "inventory_items"("id", "school_id");
CREATE UNIQUE INDEX "inventory_items_school_sku_key" ON "inventory_items"("school_id", "sku");
CREATE INDEX "inventory_items_school_branch_category_status_idx" ON "inventory_items"("school_id", "branch_id", "category_id", "status");

CREATE TABLE "inventory_warehouses" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "responsible_employee_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "inventory_warehouses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_warehouses_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_warehouses_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_warehouses_responsible_employee_school_fkey" FOREIGN KEY ("responsible_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "inventory_warehouses_id_school_id_key" ON "inventory_warehouses"("id", "school_id");
CREATE UNIQUE INDEX "inventory_warehouses_school_code_key" ON "inventory_warehouses"("school_id", "code");
CREATE INDEX "inventory_warehouses_school_branch_active_idx" ON "inventory_warehouses"("school_id", "branch_id", "is_active");

CREATE TABLE "inventory_storage_locations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "warehouse_id" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_storage_locations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_storage_locations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_storage_locations_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_storage_locations_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "inventory_storage_locations_id_school_id_key" ON "inventory_storage_locations"("id", "school_id");
CREATE UNIQUE INDEX "inventory_storage_locations_school_warehouse_code_key" ON "inventory_storage_locations"("school_id", "warehouse_id", "code");
CREATE INDEX "inventory_storage_locations_school_branch_warehouse_active_idx" ON "inventory_storage_locations"("school_id", "branch_id", "warehouse_id", "is_active");

CREATE TABLE "inventory_batches" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "item_id" UUID NOT NULL,
  "warehouse_id" UUID NOT NULL,
  "batch_number" VARCHAR(80) NOT NULL,
  "manufactured_at" DATE,
  "expires_at" DATE,
  "storage_requirements" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_batches_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_batches_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_batches_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_batches_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_batches_dates_check" CHECK ("expires_at" IS NULL OR "manufactured_at" IS NULL OR "expires_at" >= "manufactured_at")
);
CREATE UNIQUE INDEX "inventory_batches_id_school_id_key" ON "inventory_batches"("id", "school_id");
CREATE UNIQUE INDEX "inventory_batches_school_item_warehouse_number_key" ON "inventory_batches"("school_id", "item_id", "warehouse_id", "batch_number");
CREATE INDEX "inventory_batches_school_branch_item_warehouse_expiry_idx" ON "inventory_batches"("school_id", "branch_id", "item_id", "warehouse_id", "expires_at");

CREATE TABLE "inventory_balances" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "item_id" UUID NOT NULL,
  "warehouse_id" UUID NOT NULL,
  "batch_id" UUID,
  "batch_key" VARCHAR(40) NOT NULL,
  "quantity_milli" BIGINT NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "inventory_balances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_balances_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_balances_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_balances_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_balances_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_balances_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_balances_batch_key_check" CHECK (("batch_id" IS NULL AND "batch_key" = 'UNTRACKED') OR ("batch_id" IS NOT NULL AND "batch_key" = "batch_id"::text))
);
CREATE UNIQUE INDEX "inventory_balances_id_school_id_key" ON "inventory_balances"("id", "school_id");
CREATE UNIQUE INDEX "inventory_balances_school_item_warehouse_batch_key" ON "inventory_balances"("school_id", "item_id", "warehouse_id", "batch_key");
CREATE INDEX "inventory_balances_school_branch_item_warehouse_idx" ON "inventory_balances"("school_id", "branch_id", "item_id", "warehouse_id");

CREATE TABLE "inventory_transfers" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "item_id" UUID NOT NULL,
  "batch_id" UUID,
  "source_warehouse_id" UUID NOT NULL,
  "destination_warehouse_id" UUID NOT NULL,
  "quantity_milli" BIGINT NOT NULL,
  "status" "InventoryTransferStatus" NOT NULL DEFAULT 'REQUESTED',
  "reason" VARCHAR(300) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approval_reason" VARCHAR(300),
  "approved_at" TIMESTAMPTZ(3),
  "dispatched_by_user_id" UUID,
  "dispatched_at" TIMESTAMPTZ(3),
  "received_by_user_id" UUID,
  "received_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_transfers_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_transfers_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_transfers_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_transfers_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_transfers_source_warehouse_school_fkey" FOREIGN KEY ("source_warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_transfers_destination_warehouse_school_fkey" FOREIGN KEY ("destination_warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_transfers_quantity_check" CHECK ("quantity_milli" > 0),
  CONSTRAINT "inventory_transfers_warehouses_check" CHECK ("source_warehouse_id" <> "destination_warehouse_id"),
  CONSTRAINT "inventory_transfers_approval_check" CHECK ("status" NOT IN ('APPROVED', 'DISPATCHED', 'RECEIVED') OR ("approved_by_user_id" IS NOT NULL AND "approved_at" IS NOT NULL)),
  CONSTRAINT "inventory_transfers_dispatch_check" CHECK ("status" NOT IN ('DISPATCHED', 'RECEIVED') OR ("dispatched_by_user_id" IS NOT NULL AND "dispatched_at" IS NOT NULL)),
  CONSTRAINT "inventory_transfers_receive_check" CHECK ("status" <> 'RECEIVED' OR ("received_by_user_id" IS NOT NULL AND "received_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "inventory_transfers_id_school_id_key" ON "inventory_transfers"("id", "school_id");
CREATE UNIQUE INDEX "inventory_transfers_school_idempotency_key" ON "inventory_transfers"("school_id", "idempotency_key");
CREATE INDEX "inventory_transfers_school_branch_source_status_created_idx" ON "inventory_transfers"("school_id", "branch_id", "source_warehouse_id", "status", "created_at");
CREATE INDEX "inventory_transfers_school_branch_destination_status_created_idx" ON "inventory_transfers"("school_id", "branch_id", "destination_warehouse_id", "status", "created_at");

CREATE TABLE "inventory_movements" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "item_id" UUID NOT NULL,
  "warehouse_id" UUID NOT NULL,
  "batch_id" UUID,
  "transfer_id" UUID,
  "movement_type" "InventoryMovementType" NOT NULL,
  "quantity_milli" BIGINT NOT NULL,
  "unit_code" VARCHAR(16) NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "source_type" VARCHAR(48) NOT NULL,
  "source_id" VARCHAR(128) NOT NULL,
  "reason" VARCHAR(300),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_movements_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_transfer_school_fkey" FOREIGN KEY ("transfer_id", "school_id") REFERENCES "inventory_transfers"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_quantity_sign_check" CHECK ("quantity_milli" <> 0 AND (("movement_type" IN ('OPENING_STOCK', 'PURCHASE_RECEIPT', 'STOCK_RETURN', 'TRANSFER_IN', 'ADJUSTMENT_IN') AND "quantity_milli" > 0) OR ("movement_type" IN ('STOCK_ISSUE', 'TRANSFER_OUT', 'ADJUSTMENT_OUT', 'DAMAGED', 'EXPIRED', 'PURCHASE_RETURN') AND "quantity_milli" < 0)))
);
CREATE UNIQUE INDEX "inventory_movements_id_school_id_key" ON "inventory_movements"("id", "school_id");
CREATE UNIQUE INDEX "inventory_movements_school_idempotency_key" ON "inventory_movements"("school_id", "idempotency_key");
CREATE INDEX "inventory_movements_school_branch_item_warehouse_time_idx" ON "inventory_movements"("school_id", "branch_id", "item_id", "warehouse_id", "occurred_at");
CREATE INDEX "inventory_movements_school_batch_time_idx" ON "inventory_movements"("school_id", "batch_id", "occurred_at");
CREATE INDEX "inventory_movements_school_transfer_idx" ON "inventory_movements"("school_id", "transfer_id");

CREATE TABLE "inventory_reservations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "item_id" UUID NOT NULL,
  "warehouse_id" UUID NOT NULL,
  "batch_id" UUID,
  "quantity_milli" BIGINT NOT NULL,
  "source_type" VARCHAR(48) NOT NULL,
  "source_id" VARCHAR(128) NOT NULL,
  "status" "InventoryReservationStatus" NOT NULL DEFAULT 'ACTIVE',
  "expires_at" TIMESTAMPTZ(3),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_reservations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_quantity_check" CHECK ("quantity_milli" > 0)
);
CREATE UNIQUE INDEX "inventory_reservations_id_school_id_key" ON "inventory_reservations"("id", "school_id");
CREATE UNIQUE INDEX "inventory_reservations_school_idempotency_key" ON "inventory_reservations"("school_id", "idempotency_key");
CREATE INDEX "inventory_reservations_school_branch_item_warehouse_status_expiry_idx" ON "inventory_reservations"("school_id", "branch_id", "item_id", "warehouse_id", "status", "expires_at");

CREATE TYPE "InventoryIssueRequestStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PARTIALLY_ISSUED', 'ISSUED', 'CANCELLED');

CREATE TABLE "inventory_issue_requests" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "warehouse_id" UUID NOT NULL,
  "department_name" VARCHAR(120) NOT NULL,
  "reason" VARCHAR(400) NOT NULL,
  "status" "InventoryIssueRequestStatus" NOT NULL DEFAULT 'REQUESTED',
  "idempotency_key" VARCHAR(128) NOT NULL,
  "requested_by_user_id" UUID NOT NULL,
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "approval_reason" VARCHAR(400),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "inventory_issue_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_issue_requests_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_requests_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_requests_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_requests_approval_check" CHECK ("status" NOT IN ('APPROVED', 'PARTIALLY_ISSUED', 'ISSUED') OR ("approved_by_user_id" IS NOT NULL AND "approved_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "inventory_issue_requests_id_school_id_key" ON "inventory_issue_requests"("id", "school_id");
CREATE UNIQUE INDEX "inventory_issue_requests_school_idempotency_key" ON "inventory_issue_requests"("school_id", "idempotency_key");
CREATE INDEX "inventory_issue_requests_school_branch_warehouse_status_created_idx" ON "inventory_issue_requests"("school_id", "branch_id", "warehouse_id", "status", "created_at");

CREATE TABLE "inventory_issue_request_lines" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "request_id" UUID NOT NULL,
  "item_id" UUID NOT NULL,
  "batch_id" UUID,
  "batch_key" VARCHAR(40) NOT NULL,
  "requested_quantity_milli" BIGINT NOT NULL,
  "approved_quantity_milli" BIGINT,
  "issued_quantity_milli" BIGINT NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_issue_request_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_issue_request_lines_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_request_lines_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_request_lines_request_school_fkey" FOREIGN KEY ("request_id", "school_id") REFERENCES "inventory_issue_requests"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_request_lines_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_request_lines_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_issue_request_lines_quantities_check" CHECK ("requested_quantity_milli" > 0 AND "issued_quantity_milli" >= 0 AND ("approved_quantity_milli" IS NULL OR ("approved_quantity_milli" >= 0 AND "issued_quantity_milli" <= "approved_quantity_milli"))),
  CONSTRAINT "inventory_issue_request_lines_batch_key_check" CHECK (("batch_id" IS NULL AND "batch_key" = 'UNTRACKED') OR ("batch_id" IS NOT NULL AND "batch_key" = "batch_id"::text))
);
CREATE UNIQUE INDEX "inventory_issue_request_lines_id_school_id_key" ON "inventory_issue_request_lines"("id", "school_id");
CREATE UNIQUE INDEX "inventory_issue_request_lines_school_request_item_batch_key" ON "inventory_issue_request_lines"("school_id", "request_id", "item_id", "batch_key");
CREATE INDEX "inventory_issue_request_lines_school_branch_request_idx" ON "inventory_issue_request_lines"("school_id", "branch_id", "request_id");

CREATE TABLE "inventory_stocktakes" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "warehouse_id" UUID NOT NULL,
  "reference" VARCHAR(64) NOT NULL,
  "status" "InventoryStocktakeStatus" NOT NULL DEFAULT 'DRAFT',
  "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submitted_at" TIMESTAMPTZ(3),
  "approved_by_user_id" UUID,
  "approved_at" TIMESTAMPTZ(3),
  "reason" VARCHAR(300),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_stocktakes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_stocktakes_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktakes_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktakes_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktakes_approval_check" CHECK ("status" <> 'APPROVED' OR ("approved_by_user_id" IS NOT NULL AND "approved_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "inventory_stocktakes_id_school_id_key" ON "inventory_stocktakes"("id", "school_id");
CREATE UNIQUE INDEX "inventory_stocktakes_school_idempotency_key" ON "inventory_stocktakes"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "inventory_stocktakes_school_reference_key" ON "inventory_stocktakes"("school_id", "reference");
CREATE INDEX "inventory_stocktakes_school_branch_warehouse_status_started_idx" ON "inventory_stocktakes"("school_id", "branch_id", "warehouse_id", "status", "started_at");

CREATE TABLE "inventory_stocktake_items" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "stocktake_id" UUID NOT NULL,
  "item_id" UUID NOT NULL,
  "batch_id" UUID,
  "batch_key" VARCHAR(40) NOT NULL,
  "system_quantity_milli" BIGINT NOT NULL,
  "counted_quantity_milli" BIGINT,
  "reason" VARCHAR(300),
  "counted_by_user_id" UUID,
  "counted_at" TIMESTAMPTZ(3),
  CONSTRAINT "inventory_stocktake_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_stocktake_items_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktake_items_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktake_items_stocktake_school_fkey" FOREIGN KEY ("stocktake_id", "school_id") REFERENCES "inventory_stocktakes"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktake_items_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktake_items_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_stocktake_items_batch_key_check" CHECK (("batch_id" IS NULL AND "batch_key" = 'UNTRACKED') OR ("batch_id" IS NOT NULL AND "batch_key" = "batch_id"::text))
);
CREATE UNIQUE INDEX "inventory_stocktake_items_id_school_id_key" ON "inventory_stocktake_items"("id", "school_id");
CREATE UNIQUE INDEX "inventory_stocktake_items_school_stocktake_item_batch_key" ON "inventory_stocktake_items"("school_id", "stocktake_id", "item_id", "batch_key");
CREATE INDEX "inventory_stocktake_items_school_branch_stocktake_idx" ON "inventory_stocktake_items"("school_id", "branch_id", "stocktake_id");

CREATE TABLE "inventory_reorder_rules" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "item_id" UUID NOT NULL,
  "warehouse_id" UUID NOT NULL,
  "minimum_quantity_milli" BIGINT NOT NULL DEFAULT 0,
  "reorder_point_milli" BIGINT NOT NULL,
  "preferred_order_milli" BIGINT NOT NULL,
  "maximum_quantity_milli" BIGINT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "inventory_reorder_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_reorder_rules_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reorder_rules_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reorder_rules_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reorder_rules_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reorder_rules_quantities_check" CHECK ("minimum_quantity_milli" >= 0 AND "reorder_point_milli" >= "minimum_quantity_milli" AND "preferred_order_milli" > 0 AND ("maximum_quantity_milli" IS NULL OR "maximum_quantity_milli" >= "reorder_point_milli"))
);
CREATE UNIQUE INDEX "inventory_reorder_rules_id_school_id_key" ON "inventory_reorder_rules"("id", "school_id");
CREATE UNIQUE INDEX "inventory_reorder_rules_school_item_warehouse_key" ON "inventory_reorder_rules"("school_id", "item_id", "warehouse_id");
CREATE INDEX "inventory_reorder_rules_school_branch_warehouse_active_idx" ON "inventory_reorder_rules"("school_id", "branch_id", "warehouse_id", "is_active");

CREATE OR REPLACE FUNCTION "prevent_inventory_movement_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Inventory movement ledger entries cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "trg_preserve_inventory_movements" BEFORE UPDATE OR DELETE ON "inventory_movements" FOR EACH ROW EXECUTE FUNCTION "prevent_inventory_movement_mutation"();

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['inventory_categories', 'inventory_items', 'inventory_warehouses', 'inventory_storage_locations', 'inventory_batches', 'inventory_balances', 'inventory_transfers', 'inventory_movements', 'inventory_reservations', 'inventory_issue_requests', 'inventory_issue_request_lines', 'inventory_stocktakes', 'inventory_stocktake_items', 'inventory_reorder_rules'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON %I USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', 'tenant_scope_' || table_name, table_name);
  END LOOP;
END $$;
