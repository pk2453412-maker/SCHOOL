CREATE TYPE "ProcurementStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');
CREATE TYPE "QuotationStatus" AS ENUM ('RECORDED', 'SELECTED', 'DECLINED');
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');
CREATE TYPE "GoodsReceiptStatus" AS ENUM ('POSTED', 'REVERSED');
CREATE TYPE "SchoolAssetStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'IN_USE', 'UNDER_MAINTENANCE', 'LOST', 'DISPOSED', 'RETIRED');
CREATE TYPE "AssetCondition" AS ENUM ('NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED');
CREATE TYPE "AssetAssignmentStatus" AS ENUM ('ACTIVE', 'RETURNED', 'TRANSFERRED');
CREATE TYPE "AssetWorkOrderStatus" AS ENUM ('OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE "VisitorStatus" AS ENUM ('EXPECTED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW');
CREATE TYPE "AppointmentStatus" AS ENUM ('REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
CREATE TYPE "StudentPickupStatus" AS ENUM ('REQUESTED', 'RELEASED', 'REJECTED', 'CANCELLED');
CREATE TYPE "LostFoundStatus" AS ENUM ('FOUND', 'CLAIM_REQUESTED', 'RETURNED', 'DISPOSED');

CREATE TABLE "purchase_requisitions" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "requisition_no" VARCHAR(48) NOT NULL,
  "department_name" VARCHAR(120) NOT NULL, "reason" VARCHAR(500) NOT NULL, "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  "required_at" DATE, "currency" CHAR(3) NOT NULL, "status" "ProcurementStatus" NOT NULL DEFAULT 'DRAFT',
  "requested_by_user_id" UUID NOT NULL, "approved_by_user_id" UUID, "approved_at" TIMESTAMPTZ(3), "approval_reason" VARCHAR(500),
  "idempotency_key" VARCHAR(128) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "purchase_requisitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_requisitions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_requisitions_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_requisitions_approval_check" CHECK ("status" NOT IN ('APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED') OR ("approved_by_user_id" IS NOT NULL AND "approved_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "purchase_requisitions_id_school_id_key" ON "purchase_requisitions"("id", "school_id");
CREATE UNIQUE INDEX "purchase_requisitions_school_no_key" ON "purchase_requisitions"("school_id", "requisition_no");
CREATE UNIQUE INDEX "purchase_requisitions_school_idem_key" ON "purchase_requisitions"("school_id", "idempotency_key");
CREATE INDEX "purchase_requisitions_school_branch_status_created_idx" ON "purchase_requisitions"("school_id", "branch_id", "status", "created_at");

CREATE TABLE "purchase_requisition_lines" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "requisition_id" UUID NOT NULL, "item_id" UUID NOT NULL,
  "description" VARCHAR(300) NOT NULL, "quantity_milli" BIGINT NOT NULL, "estimated_unit_cost_minor" BIGINT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "purchase_requisition_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_requisition_lines_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_requisition_lines_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_requisition_lines_requisition_school_fkey" FOREIGN KEY ("requisition_id", "school_id") REFERENCES "purchase_requisitions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_requisition_lines_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_requisition_lines_quantity_check" CHECK ("quantity_milli" > 0 AND ("estimated_unit_cost_minor" IS NULL OR "estimated_unit_cost_minor" >= 0))
);
CREATE UNIQUE INDEX "purchase_requisition_lines_id_school_id_key" ON "purchase_requisition_lines"("id", "school_id");
CREATE UNIQUE INDEX "purchase_requisition_lines_school_req_item_key" ON "purchase_requisition_lines"("school_id", "requisition_id", "item_id");
CREATE INDEX "purchase_requisition_lines_school_branch_req_idx" ON "purchase_requisition_lines"("school_id", "branch_id", "requisition_id");

CREATE TABLE "supplier_quotations" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "requisition_id" UUID NOT NULL, "vendor_id" UUID NOT NULL,
  "quotation_reference" VARCHAR(80) NOT NULL, "currency" CHAR(3) NOT NULL, "delivery_minor" BIGINT NOT NULL DEFAULT 0,
  "tax_minor" BIGINT NOT NULL DEFAULT 0, "valid_until" DATE, "terms" VARCHAR(500), "status" "QuotationStatus" NOT NULL DEFAULT 'RECORDED',
  "recorded_by_user_id" UUID NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "supplier_quotations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "supplier_quotations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotations_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotations_req_school_fkey" FOREIGN KEY ("requisition_id", "school_id") REFERENCES "purchase_requisitions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotations_vendor_school_fkey" FOREIGN KEY ("vendor_id", "school_id") REFERENCES "vendors"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotations_cost_check" CHECK ("delivery_minor" >= 0 AND "tax_minor" >= 0)
);
CREATE UNIQUE INDEX "supplier_quotations_id_school_id_key" ON "supplier_quotations"("id", "school_id");
CREATE UNIQUE INDEX "supplier_quotations_school_vendor_ref_key" ON "supplier_quotations"("school_id", "vendor_id", "quotation_reference");
CREATE INDEX "supplier_quotations_school_branch_req_status_idx" ON "supplier_quotations"("school_id", "branch_id", "requisition_id", "status");

CREATE TABLE "supplier_quotation_lines" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "quotation_id" UUID NOT NULL, "item_id" UUID NOT NULL,
  "quantity_milli" BIGINT NOT NULL, "unit_cost_minor" BIGINT NOT NULL, CONSTRAINT "supplier_quotation_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "supplier_quotation_lines_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotation_lines_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotation_lines_quotation_school_fkey" FOREIGN KEY ("quotation_id", "school_id") REFERENCES "supplier_quotations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotation_lines_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotation_lines_cost_check" CHECK ("quantity_milli" > 0 AND "unit_cost_minor" >= 0)
);
CREATE UNIQUE INDEX "supplier_quotation_lines_id_school_id_key" ON "supplier_quotation_lines"("id", "school_id");
CREATE UNIQUE INDEX "supplier_quotation_lines_school_quotation_item_key" ON "supplier_quotation_lines"("school_id", "quotation_id", "item_id");
CREATE INDEX "supplier_quotation_lines_school_branch_quotation_idx" ON "supplier_quotation_lines"("school_id", "branch_id", "quotation_id");

CREATE TABLE "purchase_orders" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "order_no" VARCHAR(48) NOT NULL,
  "requisition_id" UUID NOT NULL, "quotation_id" UUID NOT NULL, "vendor_id" UUID NOT NULL, "currency" CHAR(3) NOT NULL,
  "delivery_address" VARCHAR(500) NOT NULL, "expected_at" DATE, "terms" VARCHAR(500), "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'ISSUED',
  "approved_by_user_id" UUID NOT NULL, "approved_at" TIMESTAMPTZ(3) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_orders_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_req_school_fkey" FOREIGN KEY ("requisition_id", "school_id") REFERENCES "purchase_requisitions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_quote_school_fkey" FOREIGN KEY ("quotation_id", "school_id") REFERENCES "supplier_quotations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_vendor_school_fkey" FOREIGN KEY ("vendor_id", "school_id") REFERENCES "vendors"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "purchase_orders_id_school_id_key" ON "purchase_orders"("id", "school_id");
CREATE UNIQUE INDEX "purchase_orders_school_no_key" ON "purchase_orders"("school_id", "order_no");
CREATE UNIQUE INDEX "purchase_orders_school_req_key" ON "purchase_orders"("school_id", "requisition_id");
CREATE INDEX "purchase_orders_school_branch_vendor_status_created_idx" ON "purchase_orders"("school_id", "branch_id", "vendor_id", "status", "created_at");

CREATE TABLE "purchase_order_lines" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "order_id" UUID NOT NULL, "item_id" UUID NOT NULL,
  "quantity_milli" BIGINT NOT NULL, "received_quantity_milli" BIGINT NOT NULL DEFAULT 0, "unit_cost_minor" BIGINT NOT NULL,
  CONSTRAINT "purchase_order_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_order_lines_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_order_school_fkey" FOREIGN KEY ("order_id", "school_id") REFERENCES "purchase_orders"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_item_school_fkey" FOREIGN KEY ("item_id", "school_id") REFERENCES "inventory_items"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_quantity_check" CHECK ("quantity_milli" > 0 AND "received_quantity_milli" >= 0 AND "received_quantity_milli" <= "quantity_milli" AND "unit_cost_minor" >= 0)
);
CREATE UNIQUE INDEX "purchase_order_lines_id_school_id_key" ON "purchase_order_lines"("id", "school_id");
CREATE UNIQUE INDEX "purchase_order_lines_school_order_item_key" ON "purchase_order_lines"("school_id", "order_id", "item_id");
CREATE INDEX "purchase_order_lines_school_branch_order_idx" ON "purchase_order_lines"("school_id", "branch_id", "order_id");

CREATE TABLE "goods_receipts" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "receipt_no" VARCHAR(48) NOT NULL, "order_id" UUID NOT NULL,
  "warehouse_id" UUID NOT NULL, "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "received_by_user_id" UUID NOT NULL,
  "status" "GoodsReceiptStatus" NOT NULL DEFAULT 'POSTED', "idempotency_key" VARCHAR(128) NOT NULL,
  CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "goods_receipts_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipts_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipts_order_school_fkey" FOREIGN KEY ("order_id", "school_id") REFERENCES "purchase_orders"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipts_warehouse_school_fkey" FOREIGN KEY ("warehouse_id", "school_id") REFERENCES "inventory_warehouses"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "goods_receipts_id_school_id_key" ON "goods_receipts"("id", "school_id");
CREATE UNIQUE INDEX "goods_receipts_school_no_key" ON "goods_receipts"("school_id", "receipt_no");
CREATE UNIQUE INDEX "goods_receipts_school_idem_key" ON "goods_receipts"("school_id", "idempotency_key");
CREATE INDEX "goods_receipts_school_branch_order_received_idx" ON "goods_receipts"("school_id", "branch_id", "order_id", "received_at");

CREATE TABLE "goods_receipt_lines" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "receipt_id" UUID NOT NULL, "order_line_id" UUID NOT NULL,
  "accepted_quantity_milli" BIGINT NOT NULL, "damaged_quantity_milli" BIGINT NOT NULL DEFAULT 0, "batch_id" UUID,
  CONSTRAINT "goods_receipt_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "goods_receipt_lines_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_receipt_school_fkey" FOREIGN KEY ("receipt_id", "school_id") REFERENCES "goods_receipts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_order_line_school_fkey" FOREIGN KEY ("order_line_id", "school_id") REFERENCES "purchase_order_lines"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_batch_school_fkey" FOREIGN KEY ("batch_id", "school_id") REFERENCES "inventory_batches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_quantity_check" CHECK ("accepted_quantity_milli" >= 0 AND "damaged_quantity_milli" >= 0 AND ("accepted_quantity_milli" + "damaged_quantity_milli") > 0)
);
CREATE UNIQUE INDEX "goods_receipt_lines_id_school_id_key" ON "goods_receipt_lines"("id", "school_id");
CREATE UNIQUE INDEX "goods_receipt_lines_school_receipt_order_line_key" ON "goods_receipt_lines"("school_id", "receipt_id", "order_line_id");
CREATE INDEX "goods_receipt_lines_school_branch_receipt_idx" ON "goods_receipt_lines"("school_id", "branch_id", "receipt_id");

CREATE TABLE "asset_categories" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "code" VARCHAR(40) NOT NULL, "name" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "asset_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "asset_categories_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_categories_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "asset_categories_id_school_id_key" ON "asset_categories"("id", "school_id");
CREATE UNIQUE INDEX "asset_categories_school_code_key" ON "asset_categories"("school_id", "code");
CREATE INDEX "asset_categories_school_branch_name_idx" ON "asset_categories"("school_id", "branch_id", "name");

CREATE TABLE "school_assets" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "category_id" UUID, "asset_code" VARCHAR(48) NOT NULL,
  "name" VARCHAR(160) NOT NULL, "serial_number" VARCHAR(100), "purchase_date" DATE, "acquisition_cost_minor" BIGINT,
  "currency" CHAR(3), "warranty_until" DATE, "location" VARCHAR(180), "department_name" VARCHAR(120),
  "status" "SchoolAssetStatus" NOT NULL DEFAULT 'AVAILABLE', "condition" "AssetCondition" NOT NULL DEFAULT 'GOOD',
  "tag_token" UUID NOT NULL, "created_by_user_id" UUID NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_assets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_assets_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_assets_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_assets_category_school_fkey" FOREIGN KEY ("category_id", "school_id") REFERENCES "asset_categories"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_assets_cost_check" CHECK ("acquisition_cost_minor" IS NULL OR "acquisition_cost_minor" >= 0)
);
CREATE UNIQUE INDEX "school_assets_id_school_id_key" ON "school_assets"("id", "school_id");
CREATE UNIQUE INDEX "school_assets_school_code_key" ON "school_assets"("school_id", "asset_code");
CREATE UNIQUE INDEX "school_assets_tag_token_key" ON "school_assets"("tag_token");
CREATE INDEX "school_assets_school_branch_status_name_idx" ON "school_assets"("school_id", "branch_id", "status", "name");

CREATE TABLE "asset_assignments" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "asset_id" UUID NOT NULL, "employee_id" UUID,
  "department_name" VARCHAR(120), "location" VARCHAR(180), "assigned_at" TIMESTAMPTZ(3) NOT NULL, "returned_at" TIMESTAMPTZ(3),
  "status" "AssetAssignmentStatus" NOT NULL DEFAULT 'ACTIVE', "assigned_by_user_id" UUID NOT NULL, "idempotency_key" VARCHAR(128) NOT NULL,
  CONSTRAINT "asset_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "asset_assignments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_assignments_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_assignments_asset_school_fkey" FOREIGN KEY ("asset_id", "school_id") REFERENCES "school_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_assignments_employee_school_fkey" FOREIGN KEY ("employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_assignments_return_check" CHECK (("status" = 'ACTIVE' AND "returned_at" IS NULL) OR ("status" <> 'ACTIVE' AND "returned_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "asset_assignments_id_school_id_key" ON "asset_assignments"("id", "school_id");
CREATE UNIQUE INDEX "asset_assignments_school_idem_key" ON "asset_assignments"("school_id", "idempotency_key");
CREATE INDEX "asset_assignments_school_branch_asset_status_idx" ON "asset_assignments"("school_id", "branch_id", "asset_id", "status");

CREATE TABLE "asset_work_orders" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "asset_id" UUID NOT NULL, "work_order_no" VARCHAR(48) NOT NULL,
  "title" VARCHAR(160) NOT NULL, "description" VARCHAR(800) NOT NULL, "scheduled_at" TIMESTAMPTZ(3),
  "status" "AssetWorkOrderStatus" NOT NULL DEFAULT 'OPEN', "completion_notes" VARCHAR(800), "requested_by_user_id" UUID NOT NULL,
  "completed_by_user_id" UUID, "completed_at" TIMESTAMPTZ(3), "idempotency_key" VARCHAR(128) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "asset_work_orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "asset_work_orders_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_work_orders_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_work_orders_asset_school_fkey" FOREIGN KEY ("asset_id", "school_id") REFERENCES "school_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_work_orders_complete_check" CHECK ("status" <> 'COMPLETED' OR ("completed_at" IS NOT NULL AND "completed_by_user_id" IS NOT NULL AND "completion_notes" IS NOT NULL))
);
CREATE UNIQUE INDEX "asset_work_orders_id_school_id_key" ON "asset_work_orders"("id", "school_id");
CREATE UNIQUE INDEX "asset_work_orders_school_no_key" ON "asset_work_orders"("school_id", "work_order_no");
CREATE UNIQUE INDEX "asset_work_orders_school_idem_key" ON "asset_work_orders"("school_id", "idempotency_key");
CREATE INDEX "asset_work_orders_school_branch_status_scheduled_idx" ON "asset_work_orders"("school_id", "branch_id", "status", "scheduled_at");

CREATE TABLE "front_office_visitors" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "visitor_name" VARCHAR(120) NOT NULL, "organization" VARCHAR(120),
  "contact_phone" VARCHAR(40), "host_employee_id" UUID, "purpose" VARCHAR(300) NOT NULL, "visitor_count" INTEGER NOT NULL DEFAULT 1,
  "status" "VisitorStatus" NOT NULL DEFAULT 'CHECKED_IN', "pass_token" UUID NOT NULL, "pass_expires_at" TIMESTAMPTZ(3) NOT NULL, "checked_in_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "checked_out_at" TIMESTAMPTZ(3), "checked_in_by_user_id" UUID NOT NULL, "checked_out_by_user_id" UUID, "idempotency_key" VARCHAR(128) NOT NULL,
  CONSTRAINT "front_office_visitors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "front_office_visitors_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "front_office_visitors_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "front_office_visitors_host_school_fkey" FOREIGN KEY ("host_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "front_office_visitors_count_check" CHECK ("visitor_count" BETWEEN 1 AND 20),
  CONSTRAINT "front_office_visitors_pass_expiry_check" CHECK ("pass_expires_at" > "checked_in_at"),
  CONSTRAINT "front_office_visitors_checkout_check" CHECK (("status" = 'CHECKED_OUT' AND "checked_out_at" IS NOT NULL AND "checked_out_by_user_id" IS NOT NULL) OR ("status" <> 'CHECKED_OUT' AND "checked_out_at" IS NULL))
);
CREATE UNIQUE INDEX "front_office_visitors_id_school_id_key" ON "front_office_visitors"("id", "school_id");
CREATE UNIQUE INDEX "front_office_visitors_pass_token_key" ON "front_office_visitors"("pass_token");
CREATE UNIQUE INDEX "front_office_visitors_school_idem_key" ON "front_office_visitors"("school_id", "idempotency_key");
CREATE INDEX "front_office_visitors_school_branch_status_checkedin_idx" ON "front_office_visitors"("school_id", "branch_id", "status", "checked_in_at");

CREATE TABLE "front_office_appointments" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "visitor_name" VARCHAR(120) NOT NULL, "contact_phone" VARCHAR(40),
  "host_employee_id" UUID, "purpose" VARCHAR(300) NOT NULL, "scheduled_at" TIMESTAMPTZ(3) NOT NULL, "status" "AppointmentStatus" NOT NULL DEFAULT 'REQUESTED',
  "created_by_user_id" UUID NOT NULL, "idempotency_key" VARCHAR(128) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "front_office_appointments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "front_office_appointments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "front_office_appointments_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "front_office_appointments_host_school_fkey" FOREIGN KEY ("host_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "front_office_appointments_id_school_id_key" ON "front_office_appointments"("id", "school_id");
CREATE UNIQUE INDEX "front_office_appointments_school_idem_key" ON "front_office_appointments"("school_id", "idempotency_key");
CREATE INDEX "front_office_appointments_school_branch_time_status_idx" ON "front_office_appointments"("school_id", "branch_id", "scheduled_at", "status");

CREATE TABLE "student_pickup_releases" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "student_id" UUID NOT NULL, "guardian_id" UUID NOT NULL,
  "pickup_person_name" VARCHAR(120) NOT NULL, "reason" VARCHAR(300) NOT NULL, "status" "StudentPickupStatus" NOT NULL DEFAULT 'REQUESTED',
  "guardian_consent_at" TIMESTAMPTZ(3) NOT NULL, "guardian_user_id" UUID NOT NULL, "identity_verified_at" TIMESTAMPTZ(3),
  "verified_by_user_id" UUID, "released_at" TIMESTAMPTZ(3), "released_by_user_id" UUID, "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "student_pickup_releases_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_pickup_releases_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_pickup_releases_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_pickup_releases_student_school_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_pickup_releases_guardian_school_fkey" FOREIGN KEY ("guardian_id", "school_id") REFERENCES "student_guardian_relationships"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_pickup_releases_release_check" CHECK ("status" <> 'RELEASED' OR ("identity_verified_at" IS NOT NULL AND "verified_by_user_id" IS NOT NULL AND "released_at" IS NOT NULL AND "released_by_user_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "student_pickup_releases_id_school_id_key" ON "student_pickup_releases"("id", "school_id");
CREATE UNIQUE INDEX "student_pickup_releases_school_idem_key" ON "student_pickup_releases"("school_id", "idempotency_key");
CREATE INDEX "student_pickup_releases_school_branch_status_created_idx" ON "student_pickup_releases"("school_id", "branch_id", "status", "created_at");

CREATE TABLE "lost_found_items" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID, "reference" VARCHAR(48) NOT NULL, "description" VARCHAR(500) NOT NULL,
  "found_at" TIMESTAMPTZ(3) NOT NULL, "storage_location" VARCHAR(180) NOT NULL, "status" "LostFoundStatus" NOT NULL DEFAULT 'FOUND',
  "claimed_by_user_id" UUID, "claim_notes" VARCHAR(300), "verified_by_user_id" UUID, "returned_at" TIMESTAMPTZ(3), "created_by_user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL, CONSTRAINT "lost_found_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lost_found_items_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "lost_found_items_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "lost_found_items_return_check" CHECK ("status" <> 'RETURNED' OR ("claimed_by_user_id" IS NOT NULL AND "verified_by_user_id" IS NOT NULL AND "returned_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "lost_found_items_id_school_id_key" ON "lost_found_items"("id", "school_id");
CREATE UNIQUE INDEX "lost_found_items_school_reference_key" ON "lost_found_items"("school_id", "reference");
CREATE UNIQUE INDEX "lost_found_items_school_idem_key" ON "lost_found_items"("school_id", "idempotency_key");
CREATE INDEX "lost_found_items_school_branch_status_found_idx" ON "lost_found_items"("school_id", "branch_id", "status", "found_at");

CREATE OR REPLACE FUNCTION "prevent_operations_history_delete"() RETURNS TRIGGER AS $$
BEGIN RAISE EXCEPTION 'School operations history cannot be hard-deleted.'; END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "trg_preserve_purchase_requisitions" BEFORE DELETE ON "purchase_requisitions" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_purchase_orders" BEFORE DELETE ON "purchase_orders" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_goods_receipts" BEFORE DELETE ON "goods_receipts" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_school_assets" BEFORE DELETE ON "school_assets" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_asset_assignments" BEFORE DELETE ON "asset_assignments" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_asset_work_orders" BEFORE DELETE ON "asset_work_orders" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_visitors" BEFORE DELETE ON "front_office_visitors" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_student_pickup_releases" BEFORE DELETE ON "student_pickup_releases" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_lost_found_items" BEFORE DELETE ON "lost_found_items" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['purchase_requisitions', 'purchase_requisition_lines', 'supplier_quotations', 'supplier_quotation_lines', 'purchase_orders', 'purchase_order_lines', 'goods_receipts', 'goods_receipt_lines', 'asset_categories', 'school_assets', 'asset_assignments', 'asset_work_orders', 'front_office_visitors', 'front_office_appointments', 'student_pickup_releases', 'lost_found_items'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON %I USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', 'tenant_scope_' || table_name, table_name);
  END LOOP;
END $$;
