CREATE TYPE "PurchaseReturnStatus" AS ENUM ('REQUESTED', 'REJECTED', 'POSTED');

CREATE TABLE "purchase_returns" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "return_no" VARCHAR(48) NOT NULL,
  "order_id" UUID NOT NULL,
  "receipt_id" UUID NOT NULL,
  "status" "PurchaseReturnStatus" NOT NULL DEFAULT 'REQUESTED',
  "reason" VARCHAR(500) NOT NULL,
  "vendor_confirmation" VARCHAR(300),
  "replacement_expected" BOOLEAN NOT NULL DEFAULT false,
  "credit_note_reference" VARCHAR(100),
  "requested_by_user_id" UUID NOT NULL,
  "decided_by_user_id" UUID,
  "decided_at" TIMESTAMPTZ(3),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "purchase_returns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_returns_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_returns_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_returns_order_school_fkey" FOREIGN KEY ("order_id", "school_id") REFERENCES "purchase_orders"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_returns_receipt_school_fkey" FOREIGN KEY ("receipt_id", "school_id") REFERENCES "goods_receipts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_returns_decision_check" CHECK (("status" = 'REQUESTED' AND "decided_at" IS NULL AND "decided_by_user_id" IS NULL) OR ("status" <> 'REQUESTED' AND "decided_at" IS NOT NULL AND "decided_by_user_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "purchase_returns_id_school_id_key" ON "purchase_returns"("id", "school_id");
CREATE UNIQUE INDEX "purchase_returns_school_no_key" ON "purchase_returns"("school_id", "return_no");
CREATE UNIQUE INDEX "purchase_returns_school_idem_key" ON "purchase_returns"("school_id", "idempotency_key");
CREATE INDEX "purchase_returns_school_branch_status_created_idx" ON "purchase_returns"("school_id", "branch_id", "status", "created_at");

CREATE TABLE "purchase_return_lines" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "branch_id" UUID,
  "return_id" UUID NOT NULL,
  "receipt_line_id" UUID NOT NULL,
  "quantity_milli" BIGINT NOT NULL,
  CONSTRAINT "purchase_return_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_return_lines_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_return_lines_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_return_lines_return_school_fkey" FOREIGN KEY ("return_id", "school_id") REFERENCES "purchase_returns"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_return_lines_receipt_line_school_fkey" FOREIGN KEY ("receipt_line_id", "school_id") REFERENCES "goods_receipt_lines"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_return_lines_quantity_check" CHECK ("quantity_milli" > 0)
);
CREATE UNIQUE INDEX "purchase_return_lines_id_school_id_key" ON "purchase_return_lines"("id", "school_id");
CREATE UNIQUE INDEX "purchase_return_lines_school_return_receipt_line_key" ON "purchase_return_lines"("school_id", "return_id", "receipt_line_id");
CREATE INDEX "purchase_return_lines_school_branch_receipt_line_idx" ON "purchase_return_lines"("school_id", "branch_id", "receipt_line_id");

CREATE TRIGGER "trg_preserve_purchase_returns" BEFORE DELETE ON "purchase_returns" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();
CREATE TRIGGER "trg_preserve_purchase_return_lines" BEFORE DELETE ON "purchase_return_lines" FOR EACH ROW EXECUTE FUNCTION "prevent_operations_history_delete"();

ALTER TABLE "purchase_returns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "purchase_returns" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_purchase_returns" ON "purchase_returns" USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid) WITH CHECK (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
ALTER TABLE "purchase_return_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "purchase_return_lines" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_scope_purchase_return_lines" ON "purchase_return_lines" USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid) WITH CHECK (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
