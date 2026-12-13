CREATE TYPE "SubscriptionLifecycleStatus" AS ENUM ('DRAFT','TRIALING','PENDING_PAYMENT','ACTIVE','PAST_DUE','GRACE_PERIOD','EXPIRED','SUSPENDED','CANCELLED');
CREATE TYPE "BillingInvoiceStatus" AS ENUM ('DRAFT','ISSUED','PARTIALLY_PAID','PAID','OVERDUE','VOID');
CREATE TYPE "BillingPaymentStatus" AS ENUM ('CREATED','AUTHORIZED','CAPTURED','FAILED','CANCELLED','REVERSED','REFUNDED');
CREATE TYPE "ManualPaymentStatus" AS ENUM ('PENDING_VERIFICATION','VERIFIED','REJECTED','REVERSED');
CREATE TYPE "BillingRefundStatus" AS ENUM ('REQUESTED','APPROVED','PROCESSING','COMPLETED','FAILED','CANCELLED');
CREATE TYPE "UsageReservationStatus" AS ENUM ('RESERVED','COMMITTED','RELEASED','EXPIRED');

CREATE TABLE "school_billing_profiles" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "legal_name" VARCHAR(240) NOT NULL, "contact_name" VARCHAR(160),
  "email" VARCHAR(254), "phone" VARCHAR(40),
  "address_line_1" VARCHAR(200) NOT NULL, "address_line_2" VARCHAR(200),
  "city" VARCHAR(120) NOT NULL, "state_province" VARCHAR(120) NOT NULL,
  "country_code" CHAR(2) NOT NULL, "postal_code" VARCHAR(24) NOT NULL,
  "gstin" VARCHAR(15), "tax_config" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_billing_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_billing_profiles_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "school_billing_profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "school_subscriptions" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "plan_version_id" UUID NOT NULL,
  "status" "SubscriptionLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
  "billing_cycle" VARCHAR(16) NOT NULL, "currency" CHAR(3) NOT NULL,
  "agreed_price_minor" VARCHAR(19) NOT NULL, "snapshot" JSONB NOT NULL,
  "current_period_start" TIMESTAMPTZ(3) NOT NULL, "current_period_end" TIMESTAMPTZ(3) NOT NULL,
  "trial_ends_at" TIMESTAMPTZ(3), "grace_ends_at" TIMESTAMPTZ(3), "renewal_at" TIMESTAMPTZ(3),
  "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false, "cancelled_at" TIMESTAMPTZ(3),
  "cancellation_reason" VARCHAR(500), "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_subscriptions_school_id_id_key" UNIQUE ("school_id","id"),
  CONSTRAINT "school_subscriptions_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
  CONSTRAINT "school_subscriptions_minor_check" CHECK ("agreed_price_minor" ~ '^(0|[1-9][0-9]*)$'),
  CONSTRAINT "school_subscriptions_period_check" CHECK ("current_period_end" > "current_period_start"),
  CONSTRAINT "school_subscriptions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_subscriptions_plan_version_fkey" FOREIGN KEY ("plan_version_id") REFERENCES "plan_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "school_subscriptions_one_active_period"
  ON "school_subscriptions"("school_id")
  WHERE "status" IN ('TRIALING','PENDING_PAYMENT','ACTIVE','PAST_DUE','GRACE_PERIOD');
CREATE INDEX "school_subscriptions_school_status_renewal_idx" ON "school_subscriptions"("school_id","status","renewal_at");
CREATE INDEX "school_subscriptions_status_period_idx" ON "school_subscriptions"("status","current_period_end");

CREATE TABLE "subscription_events" (
  "id" UUID NOT NULL, "subscription_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "event_type" VARCHAR(80) NOT NULL, "from_status" VARCHAR(32), "to_status" VARCHAR(32),
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscription_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_events_subscription_fkey" FOREIGN KEY ("subscription_id","school_id") REFERENCES "school_subscriptions"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "subscription_events_school_subscription_created_idx" ON "subscription_events"("school_id","subscription_id","created_at");

CREATE TABLE "billing_invoices" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "subscription_id" UUID,
  "invoice_number" VARCHAR(80) NOT NULL, "status" "BillingInvoiceStatus" NOT NULL DEFAULT 'DRAFT',
  "currency" CHAR(3) NOT NULL, "snapshot" JSONB NOT NULL,
  "subtotal_minor" VARCHAR(19) NOT NULL, "discount_minor" VARCHAR(19) NOT NULL DEFAULT '0',
  "tax_minor" VARCHAR(19) NOT NULL DEFAULT '0', "total_minor" VARCHAR(19) NOT NULL,
  "paid_minor" VARCHAR(19) NOT NULL DEFAULT '0',
  "issue_date" TIMESTAMPTZ(3), "due_date" TIMESTAMPTZ(3), "period_start" TIMESTAMPTZ(3), "period_end" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "billing_invoices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "billing_invoices_school_id_id_key" UNIQUE ("school_id","id"),
  CONSTRAINT "billing_invoices_invoice_number_key" UNIQUE ("invoice_number"),
  CONSTRAINT "billing_invoices_money_check" CHECK (
    "currency" ~ '^[A-Z]{3}$'
    AND "subtotal_minor" ~ '^(0|[1-9][0-9]*)$'
    AND "discount_minor" ~ '^(0|[1-9][0-9]*)$'
    AND "tax_minor" ~ '^(0|[1-9][0-9]*)$'
    AND "total_minor" ~ '^(0|[1-9][0-9]*)$'
    AND "paid_minor" ~ '^(0|[1-9][0-9]*)$'
  ),
  CONSTRAINT "billing_invoices_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "billing_invoices_subscription_fkey" FOREIGN KEY ("subscription_id","school_id") REFERENCES "school_subscriptions"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "billing_invoices_school_status_issue_idx" ON "billing_invoices"("school_id","status","issue_date");
CREATE INDEX "billing_invoices_status_due_idx" ON "billing_invoices"("status","due_date");

CREATE TABLE "billing_invoice_items" (
  "id" UUID NOT NULL, "invoice_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "description" VARCHAR(300) NOT NULL, "quantity" INTEGER NOT NULL DEFAULT 1,
  "unit_minor" VARCHAR(19) NOT NULL, "line_minor" VARCHAR(19) NOT NULL,
  CONSTRAINT "billing_invoice_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "billing_invoice_items_invoice_fkey" FOREIGN KEY ("invoice_id","school_id") REFERENCES "billing_invoices"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "billing_invoice_items_school_invoice_idx" ON "billing_invoice_items"("school_id","invoice_id");

CREATE TABLE "billing_payments" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "status" "BillingPaymentStatus" NOT NULL DEFAULT 'CREATED',
  "method" VARCHAR(32) NOT NULL, "currency" CHAR(3) NOT NULL, "amount_minor" VARCHAR(19) NOT NULL,
  "provider" VARCHAR(40) NOT NULL, "provider_payment_id" VARCHAR(128), "provider_order_id" VARCHAR(128),
  "captured_at" TIMESTAMPTZ(3), "reversed_at" TIMESTAMPTZ(3), "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "billing_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "billing_payments_school_id_id_key" UNIQUE ("school_id","id"),
  CONSTRAINT "billing_payments_provider_payment_key" UNIQUE ("provider","provider_payment_id"),
  CONSTRAINT "billing_payments_money_check" CHECK ("currency" ~ '^[A-Z]{3}$' AND "amount_minor" ~ '^(0|[1-9][0-9]*)$'),
  CONSTRAINT "billing_payments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "billing_payments_school_status_created_idx" ON "billing_payments"("school_id","status","created_at");

CREATE TABLE "payment_attempts" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "payment_id" UUID NOT NULL,
  "provider_order_id" VARCHAR(128) NOT NULL, "amount_minor" VARCHAR(19) NOT NULL,
  "currency" CHAR(3) NOT NULL, "status" VARCHAR(32) NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_attempts_provider_order_key" UNIQUE ("provider_order_id"),
  CONSTRAINT "payment_attempts_payment_fkey" FOREIGN KEY ("payment_id","school_id") REFERENCES "billing_payments"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "payment_allocations" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "payment_id" UUID NOT NULL, "invoice_id" UUID NOT NULL,
  "amount_minor" VARCHAR(19) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_allocations_payment_invoice_key" UNIQUE ("payment_id","invoice_id"),
  CONSTRAINT "payment_allocations_amount_check" CHECK ("amount_minor" ~ '^(0|[1-9][0-9]*)$'),
  CONSTRAINT "payment_allocations_payment_fkey" FOREIGN KEY ("payment_id","school_id") REFERENCES "billing_payments"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_allocations_invoice_fkey" FOREIGN KEY ("invoice_id","school_id") REFERENCES "billing_invoices"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "manual_payments" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "payment_id" UUID NOT NULL,
  "status" "ManualPaymentStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "payment_method" VARCHAR(32) NOT NULL, "transaction_ref" VARCHAR(128), "payment_date" TIMESTAMPTZ(3) NOT NULL,
  "proof_asset_id" UUID, "internal_notes" VARCHAR(1000), "submitted_by" UUID, "verified_by" UUID, "verified_at" TIMESTAMPTZ(3),
  CONSTRAINT "manual_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "manual_payments_payment_key" UNIQUE ("payment_id"),
  CONSTRAINT "manual_payments_school_transaction_key" UNIQUE ("school_id","transaction_ref"),
  CONSTRAINT "manual_payments_payment_fkey" FOREIGN KEY ("payment_id","school_id") REFERENCES "billing_payments"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "billing_refunds" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "payment_id" UUID NOT NULL, "invoice_id" UUID,
  "status" "BillingRefundStatus" NOT NULL DEFAULT 'REQUESTED', "amount_minor" VARCHAR(19) NOT NULL,
  "currency" CHAR(3) NOT NULL, "reason" VARCHAR(500) NOT NULL, "provider_refund_id" VARCHAR(128),
  "requested_by" UUID, "approved_by" UUID, "approved_at" TIMESTAMPTZ(3), "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "billing_refunds_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "billing_refunds_school_id_id_key" UNIQUE ("school_id","id"),
  CONSTRAINT "billing_refunds_provider_refund_key" UNIQUE ("provider_refund_id"),
  CONSTRAINT "billing_refunds_payment_fkey" FOREIGN KEY ("payment_id","school_id") REFERENCES "billing_payments"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "billing_refunds_invoice_fkey" FOREIGN KEY ("invoice_id","school_id") REFERENCES "billing_invoices"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "billing_credit_notes" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "invoice_id" UUID NOT NULL,
  "credit_number" VARCHAR(80) NOT NULL, "currency" CHAR(3) NOT NULL, "amount_minor" VARCHAR(19) NOT NULL,
  "reason" VARCHAR(500) NOT NULL, "snapshot" JSONB NOT NULL,
  "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "billing_credit_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "billing_credit_notes_school_id_id_key" UNIQUE ("school_id","id"),
  CONSTRAINT "billing_credit_notes_credit_number_key" UNIQUE ("credit_number"),
  CONSTRAINT "billing_credit_notes_invoice_fkey" FOREIGN KEY ("invoice_id","school_id") REFERENCES "billing_invoices"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "payment_webhook_events" (
  "id" UUID NOT NULL, "provider" VARCHAR(40) NOT NULL, "provider_event_id" VARCHAR(128) NOT NULL,
  "event_name" VARCHAR(128) NOT NULL, "payload_hash" CHAR(64) NOT NULL, "payload" JSONB NOT NULL,
  "accepted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processed_at" TIMESTAMPTZ(3), "failed_at" TIMESTAMPTZ(3), "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "error_code" VARCHAR(100),
  CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_webhook_events_provider_event_key" UNIQUE ("provider","provider_event_id")
);

CREATE TABLE "coupons" (
  "id" UUID NOT NULL, "code" VARCHAR(64) NOT NULL, "kind" VARCHAR(16) NOT NULL,
  "value_basis_points" INTEGER, "fixed_minor" VARCHAR(19), "currency" CHAR(3),
  "max_redemptions" INTEGER, "max_redemptions_per_school" INTEGER, "minimum_amount_minor" VARCHAR(19),
  "starts_at" TIMESTAMPTZ(3) NOT NULL, "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true, "school_specific" BOOLEAN NOT NULL DEFAULT false,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "coupons_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "coupons_code_key" UNIQUE ("code"),
  CONSTRAINT "coupons_date_check" CHECK ("expires_at" > "starts_at")
);

CREATE TABLE "coupon_redemptions" (
  "id" UUID NOT NULL, "coupon_id" UUID NOT NULL, "school_id" UUID NOT NULL, "invoice_id" UUID,
  "discount_minor" VARCHAR(19) NOT NULL, "currency" CHAR(3) NOT NULL,
  "redeemed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "coupon_redemptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "coupon_redemptions_unique" UNIQUE ("coupon_id","school_id","invoice_id"),
  CONSTRAINT "coupon_redemptions_coupon_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "coupon_redemptions_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "usage_counters" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "resource_key" VARCHAR(80) NOT NULL,
  "used_value" VARCHAR(19) NOT NULL, "reserved_value" VARCHAR(19) NOT NULL DEFAULT '0',
  "observed_at" TIMESTAMPTZ(3) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "usage_counters_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "usage_counters_school_resource_key" UNIQUE ("school_id","resource_key"),
  CONSTRAINT "usage_counters_values_check" CHECK ("used_value" ~ '^(0|[1-9][0-9]*)$' AND "reserved_value" ~ '^(0|[1-9][0-9]*)$'),
  CONSTRAINT "usage_counters_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "usage_reservations" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "resource_key" VARCHAR(80) NOT NULL,
  "amount" VARCHAR(19) NOT NULL, "status" "UsageReservationStatus" NOT NULL DEFAULT 'RESERVED',
  "expires_at" TIMESTAMPTZ(3) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" TIMESTAMPTZ(3),
  CONSTRAINT "usage_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "usage_reservations_amount_check" CHECK ("amount" ~ '^(0|[1-9][0-9]*)$'),
  CONSTRAINT "usage_reservations_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "usage_reservations_school_resource_status_expiry_idx" ON "usage_reservations"("school_id","resource_key","status","expires_at");

-- Tenant-safe RLS for every school-owned billing table.
ALTER TABLE "school_billing_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_invoice_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "manual_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_refunds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_credit_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usage_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usage_reservations" ENABLE ROW LEVEL SECURITY;

GRANT SELECT,INSERT,UPDATE ON
  "school_billing_profiles","school_subscriptions","subscription_events","billing_invoices",
  "billing_invoice_items","billing_payments","payment_attempts","payment_allocations",
  "manual_payments","billing_refunds","billing_credit_notes","usage_counters","usage_reservations"
TO arclivo_app;
GRANT SELECT,INSERT,UPDATE ON "payment_webhook_events","coupons","coupon_redemptions" TO arclivo_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON
  "school_billing_profiles","school_subscriptions","subscription_events","billing_invoices",
  "billing_invoice_items","billing_payments","payment_attempts","payment_allocations",
  "manual_payments","billing_refunds","billing_credit_notes","payment_webhook_events",
  "coupons","coupon_redemptions","usage_counters","usage_reservations"
TO arclivo_migrator;

DO $$
DECLARE tenant_table TEXT;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'school_billing_profiles','school_subscriptions','subscription_events','billing_invoices',
    'billing_invoice_items','billing_payments','payment_attempts','payment_allocations',
    'manual_payments','billing_refunds','billing_credit_notes','usage_counters','usage_reservations'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      tenant_table || '_tenant_access', tenant_table
    );
  END LOOP;
END $$;

ALTER TABLE "payment_webhook_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "coupons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "coupon_redemptions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "app_platform_webhook_events" ON "payment_webhook_events" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "app_verified_webhook_acceptance" ON "payment_webhook_events" FOR INSERT TO arclivo_app
  WITH CHECK (
    "provider" = 'razorpay'
    AND NULLIF(current_setting('app.webhook_provider', true), '') = 'razorpay'
  );

CREATE POLICY "app_platform_coupons" ON "coupons" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "app_school_coupon_redemptions" ON "coupon_redemptions" FOR ALL TO arclivo_app
  USING (
    school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  )
  WITH CHECK (
    school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );

INSERT INTO "permissions" (
  "id","key","display_name","description","module","action","allowed_scopes","contexts","risk","delegable","status","created_at","updated_at"
) VALUES
  (gen_random_uuid(),'platform.subscriptions.view','Platform Subscriptions View','Allows viewing centralized SaaS subscriptions.','platform.subscriptions','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.subscriptions.manage','Platform Subscriptions Manage','Allows creating and changing centralized SaaS subscriptions.','platform.subscriptions','manage',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.invoices.view','Platform Billing Invoices View','Allows viewing SaaS invoices.','platform.billing.invoices','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.invoices.issue','Platform Billing Invoices Issue','Allows issuing SaaS invoices.','platform.billing.invoices','issue',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.payments.view','Platform Billing Payments View','Allows viewing SaaS payments.','platform.billing.payments','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.payments.record','Platform Billing Payments Record','Allows recording offline SaaS payments.','platform.billing.payments','record',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.payments.approve','Platform Billing Payments Approve','Allows independently approving offline SaaS payments.','platform.billing.payments','approve',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.refunds.request','Platform Billing Refunds Request','Allows requesting SaaS refunds.','platform.billing.refunds','request',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.billing.refunds.approve','Platform Billing Refunds Approve','Allows independently approving SaaS refunds.','platform.billing.refunds','approve',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.billing.view','School Billing View','Allows viewing the school billing account.','school.billing','view',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.billing.pay','School Billing Pay','Allows initiating an authorized school billing payment.','school.billing','pay',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'PLANNED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.billing.renew','School Billing Renew','Allows renewing an authorized school subscription.','school.billing','renew',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'PLANNED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.billing.change_plan','School Billing Change Plan','Allows requesting an authorized subscription plan change.','school.billing','change_plan',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'PLANNED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.billing.download_invoice','School Billing Download Invoice','Allows downloading authorized school invoices.','school.billing','download_invoice',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",false,'PLANNED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.billing.manage_profile','School Billing Manage Profile','Allows managing the school billing profile.','school.billing','manage_profile',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name"=EXCLUDED."display_name","description"=EXCLUDED."description","module"=EXCLUDED."module",
  "action"=EXCLUDED."action","allowed_scopes"=EXCLUDED."allowed_scopes","contexts"=EXCLUDED."contexts",
  "risk"=EXCLUDED."risk","delegable"=EXCLUDED."delegable","status"=EXCLUDED."status","updated_at"=CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" role
JOIN "permissions" permission ON permission."key" IN (
  'platform.subscriptions.view','platform.subscriptions.manage','platform.billing.invoices.view','platform.billing.invoices.issue',
  'platform.billing.payments.view','platform.billing.payments.record','platform.billing.payments.approve',
  'platform.billing.refunds.request','platform.billing.refunds.approve'
)
WHERE role."key"='SUPER_ADMIN' AND role."context"='PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" role
JOIN "permissions" permission ON permission."key" IN (
  'platform.subscriptions.view','platform.subscriptions.manage','platform.billing.invoices.view','platform.billing.invoices.issue',
  'platform.billing.payments.view','platform.billing.payments.record','platform.billing.refunds.request'
)
WHERE role."key"='BILLING_MANAGER' AND role."context"='PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(), role."id", permission."id", ARRAY['SCHOOL'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" role
JOIN "permissions" permission ON permission."key" IN (
  'school.billing.view','school.billing.pay','school.billing.renew','school.billing.change_plan',
  'school.billing.download_invoice','school.billing.manage_profile'
)
WHERE role."key"='SCHOOL_OWNER' AND role."context"='SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version"="version"+1,"updated_at"=CURRENT_TIMESTAMP
WHERE "context"='PLATFORM' AND "scope_key"='PLATFORM';

CREATE FUNCTION public.reject_billing_financial_delete()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  RAISE EXCEPTION 'Billing financial records are append-only and cannot be deleted'
    USING ERRCODE='55000';
END;
$$;
REVOKE ALL ON FUNCTION public.reject_billing_financial_delete() FROM PUBLIC;

DO $$
DECLARE financial_table TEXT;
BEGIN
  FOREACH financial_table IN ARRAY ARRAY[
    'billing_invoices','billing_invoice_items','billing_payments','payment_allocations',
    'manual_payments','billing_refunds','billing_credit_notes','payment_attempts'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION public.reject_billing_financial_delete()',
      financial_table || '_prevent_delete', financial_table
    );
  END LOOP;
END $$;

CREATE FUNCTION public.reject_issued_invoice_mutation()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF OLD."status" <> 'DRAFT' AND
     (NEW."snapshot" IS DISTINCT FROM OLD."snapshot"
      OR NEW."subtotal_minor" IS DISTINCT FROM OLD."subtotal_minor"
      OR NEW."discount_minor" IS DISTINCT FROM OLD."discount_minor"
      OR NEW."tax_minor" IS DISTINCT FROM OLD."tax_minor"
      OR NEW."total_minor" IS DISTINCT FROM OLD."total_minor"
      OR NEW."currency" IS DISTINCT FROM OLD."currency"
      OR NEW."invoice_number" IS DISTINCT FROM OLD."invoice_number")
  THEN
    RAISE EXCEPTION 'Issued invoice snapshots are immutable'
      USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.reject_issued_invoice_mutation() FROM PUBLIC;
CREATE TRIGGER "billing_invoices_snapshot_immutable"
BEFORE UPDATE ON "billing_invoices"
FOR EACH ROW EXECUTE FUNCTION public.reject_issued_invoice_mutation();
