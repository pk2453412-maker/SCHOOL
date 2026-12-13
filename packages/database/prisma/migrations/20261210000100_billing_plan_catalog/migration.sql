CREATE TYPE "SubscriptionPlanStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED');

CREATE TABLE "subscription_plans" (
  "id" UUID NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "status" "SubscriptionPlanStatus" NOT NULL DEFAULT 'DRAFT',
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "is_recommended" BOOLEAN NOT NULL DEFAULT false,
  "is_public" BOOLEAN NOT NULL DEFAULT false,
  "active_version_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_plans_code_key" UNIQUE ("code"),
  CONSTRAINT "subscription_plans_active_version_id_key" UNIQUE ("active_version_id"),
  CONSTRAINT "subscription_plans_id_active_version_id_key" UNIQUE ("id", "active_version_id"),
  CONSTRAINT "subscription_plans_code_format_check" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{1,39}$'),
  CONSTRAINT "subscription_plans_display_order_check" CHECK ("display_order" >= 0),
  CONSTRAINT "subscription_plans_active_version_check" CHECK ("status" <> 'ACTIVE' OR "active_version_id" IS NOT NULL)
);

CREATE TABLE "plan_versions" (
  "id" UUID NOT NULL,
  "plan_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "configuration" JSONB NOT NULL,
  "effective_from" TIMESTAMPTZ(3) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plan_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "plan_versions_plan_id_version_key" UNIQUE ("plan_id", "version"),
  CONSTRAINT "plan_versions_plan_id_id_key" UNIQUE ("plan_id", "id"),
  CONSTRAINT "plan_versions_version_check" CHECK ("version" > 0),
  CONSTRAINT "plan_versions_configuration_object_check" CHECK (jsonb_typeof("configuration") = 'object'),
  CONSTRAINT "plan_versions_plan_id_fkey"
    FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "subscription_plans"
  ADD CONSTRAINT "subscription_plans_active_version_fkey"
  FOREIGN KEY ("id", "active_version_id") REFERENCES "plan_versions"("plan_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "subscription_plans_status_display_order_idx"
  ON "subscription_plans"("status", "display_order");
CREATE INDEX "plan_versions_plan_id_effective_from_idx"
  ON "plan_versions"("plan_id", "effective_from");

CREATE FUNCTION public.reject_plan_version_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'Plan versions are immutable; create a new version instead'
    USING ERRCODE = '55000';
END;
$$;
REVOKE ALL ON FUNCTION public.reject_plan_version_mutation() FROM PUBLIC;

CREATE TRIGGER "plan_versions_immutable"
BEFORE UPDATE OR DELETE ON "plan_versions"
FOR EACH ROW EXECUTE FUNCTION public.reject_plan_version_mutation();

ALTER TABLE "subscription_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plan_versions" ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON "subscription_plans" TO arclivo_app;
GRANT SELECT, INSERT ON "plan_versions" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON "subscription_plans" TO arclivo_platform_admin;
GRANT SELECT, INSERT ON "plan_versions" TO arclivo_platform_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON "subscription_plans", "plan_versions" TO arclivo_migrator;

CREATE POLICY "app_platform_subscription_plans_read"
  ON "subscription_plans" FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "app_platform_subscription_plans_insert"
  ON "subscription_plans" FOR INSERT TO arclivo_app
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "app_platform_subscription_plans_update"
  ON "subscription_plans" FOR UPDATE TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "app_platform_plan_versions_read"
  ON "plan_versions" FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "app_platform_plan_versions_insert"
  ON "plan_versions" FOR INSERT TO arclivo_app
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "platform_admin_subscription_plans"
  ON "subscription_plans" FOR ALL TO arclivo_platform_admin
  USING (true) WITH CHECK (true);
CREATE POLICY "platform_admin_plan_versions"
  ON "plan_versions" FOR ALL TO arclivo_platform_admin
  USING (true) WITH CHECK (true);

INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status",
  "created_at", "updated_at"
)
VALUES
  (
    gen_random_uuid(), 'platform.billing.plans.view', 'Platform Billing Plans View',
    'Allows viewing centralized SaaS subscription plans.', 'platform.billing.plans', 'view',
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"],
    'LOW'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus",
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid(), 'platform.billing.plans.create', 'Platform Billing Plans Create',
    'Allows creating draft SaaS subscription plans and immutable plan versions.',
    'platform.billing.plans', 'create',
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"],
    'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus",
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid(), 'platform.billing.plans.publish', 'Platform Billing Plans Publish',
    'Allows publishing a SaaS subscription plan version for new subscriptions.',
    'platform.billing.plans', 'publish',
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"],
    'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus",
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid(), 'platform.billing.plans.update', 'Platform Billing Plans Update',
    'Allows updating SaaS subscription plan metadata.', 'platform.billing.plans', 'update',
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"],
    'HIGH'::"PermissionRisk", false, 'PLANNED'::"PermissionStatus",
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid(), 'platform.billing.plans.archive', 'Platform Billing Plans Archive',
    'Allows archiving a SaaS subscription plan.', 'platform.billing.plans', 'archive',
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"],
    'HIGH'::"PermissionRisk", false, 'PLANNED'::"PermissionStatus",
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  )
ON CONFLICT ("key") DO UPDATE SET
  "display_name" = EXCLUDED."display_name",
  "description" = EXCLUDED."description",
  "module" = EXCLUDED."module",
  "action" = EXCLUDED."action",
  "allowed_scopes" = EXCLUDED."allowed_scopes",
  "contexts" = EXCLUDED."contexts",
  "risk" = EXCLUDED."risk",
  "delegable" = EXCLUDED."delegable",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT
  gen_random_uuid(), role."id", permission."id",
  ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" = 'platform.billing.plans.view'
WHERE role."context" = 'PLATFORM' AND role."school_id" IS NULL
  AND role."key" IN ('SUPER_ADMIN', 'PLATFORM_ADMIN', 'BILLING_MANAGER')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes", "created_at")
SELECT
  gen_random_uuid(), role."id", permission."id",
  ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN ('platform.billing.plans.create', 'platform.billing.plans.publish')
WHERE role."context" = 'PLATFORM' AND role."school_id" IS NULL
  AND role."key" = 'SUPER_ADMIN'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "context" = 'PLATFORM' AND "scope_key" = 'PLATFORM';
