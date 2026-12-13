-- Phase 13: Component Library Metadata, Entitlements, and Favorites (with Tenant RLS)

CREATE TYPE "WebsiteComponentLifecycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'DEPRECATED', 'ARCHIVED');

CREATE TABLE "website_component_metadata" (
  "id" UUID NOT NULL,
  "component_key" VARCHAR(80) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "category" VARCHAR(40) NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "lifecycle_status" "WebsiteComponentLifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
  "entitlement_tier" VARCHAR(24) NOT NULL DEFAULT 'standard',
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "tags" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "supported_website_types" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_component_metadata_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_component_metadata_component_key_key" UNIQUE ("component_key"),
  CONSTRAINT "website_component_metadata_tier_check" CHECK ("entitlement_tier" IN ('standard', 'premium'))
);

CREATE INDEX "website_component_metadata_lookup_idx"
  ON "website_component_metadata"("category", "lifecycle_status", "display_order");

CREATE TABLE "website_component_entitlements" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "resource_type" VARCHAR(24) NOT NULL,
  "resource_key" VARCHAR(80) NOT NULL,
  "is_allowed" BOOLEAN NOT NULL DEFAULT true,
  "reason" VARCHAR(300),
  "granted_by" UUID,
  "expires_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_component_entitlements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_component_entitlements_unique" UNIQUE ("school_id", "resource_type", "resource_key"),
  CONSTRAINT "website_component_entitlements_type_check" CHECK ("resource_type" IN ('COMPONENT', 'TEMPLATE')),
  CONSTRAINT "website_component_entitlements_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "website_component_entitlements_lookup_idx"
  ON "website_component_entitlements"("school_id", "resource_type", "is_allowed");

CREATE TABLE "website_component_favorites" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID,
  "component_key" VARCHAR(80) NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "website_component_favorites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "website_component_favorites_unique" UNIQUE ("user_id", "school_id", "component_key"),
  CONSTRAINT "website_component_favorites_user_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "website_component_favorites_school_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "website_component_favorites_lookup_idx"
  ON "website_component_favorites"("user_id", "school_id", "sort_order");

ALTER TABLE "website_component_metadata" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_component_metadata" FORCE ROW LEVEL SECURITY;

ALTER TABLE "website_component_entitlements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_component_entitlements" FORCE ROW LEVEL SECURITY;

ALTER TABLE "website_component_favorites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "website_component_favorites" FORCE ROW LEVEL SECURITY;

-- Registry metadata is globally readable by authenticated runtime/public context and writable only by verified platform admins.
CREATE POLICY "component_metadata_read_access" ON "website_component_metadata" FOR SELECT TO arclivo_app
  USING (true);

CREATE POLICY "component_metadata_platform_write" ON "website_component_metadata" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

-- Per-school component/template entitlement overrides are strictly tenant-isolated.
CREATE POLICY "component_entitlements_tenant_read" ON "website_component_entitlements" FOR SELECT TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
  );

CREATE POLICY "component_entitlements_platform_write" ON "website_component_entitlements" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

-- Per-user/school component favorites are strictly isolated to the owning user & school/platform context.
CREATE POLICY "component_favorites_owner_access" ON "website_component_favorites" FOR ALL TO arclivo_app
  USING (
    "user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND (
      "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
      OR ("school_id" IS NULL AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
    )
  )
  WITH CHECK (
    "user_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND (
      "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
      OR ("school_id" IS NULL AND NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
    )
  );

DO $$
DECLARE
  admin_table TEXT;
BEGIN
  FOREACH admin_table IN ARRAY ARRAY[
    'website_component_metadata',
    'website_component_entitlements',
    'website_component_favorites'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_platform_admin USING (true) WITH CHECK (true)',
      admin_table || '_platform_admin_access', admin_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_migrator USING (true) WITH CHECK (true)',
      admin_table || '_migrator_access', admin_table
    );
  END LOOP;
END $$;
