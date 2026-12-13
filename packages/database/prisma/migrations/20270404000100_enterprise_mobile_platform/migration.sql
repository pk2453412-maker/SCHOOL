-- Phase 29: Enterprise Android & iOS Mobile Application Platform

-- Enums
CREATE TYPE "MobilePushDeliveryStatus" AS ENUM (
  'QUEUED',
  'PROVIDER_ACCEPTED',
  'FAILED',
  'SKIPPED_UNCONFIGURED',
  'TOKEN_REVOKED'
);

CREATE TYPE "MobileSyncStatus" AS ENUM (
  'LOCAL_DRAFT',
  'PENDING_SYNC',
  'SYNCING',
  'SYNCED',
  'CONFLICT',
  'REJECTED',
  'CANCELLED'
);

CREATE TYPE "MobileSecurityEventType" AS ENUM (
  'REFRESH_TOKEN_REUSE_DETECTED',
  'CONCURRENT_REFRESH_BLOCKED',
  'SESSION_REVOKED',
  'LOGOUT_ALL_DEVICES',
  'INVALID_DEEP_LINK',
  'CROSS_TENANT_REJECTED',
  'UNTRUSTED_QR_REJECTED',
  'SYNC_CONFLICT_REJECTED'
);

-- Extend existing Phase 25 mobile device registrations cleanly
ALTER TABLE "comm_mobile_device_registrations"
  ADD COLUMN IF NOT EXISTS "membership_id" UUID,
  ADD COLUMN IF NOT EXISTS "device_key_id" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "provider" VARCHAR(24) NOT NULL DEFAULT 'EXPO_PUSH',
  ADD COLUMN IF NOT EXISTS "device_name" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "app_version" VARCHAR(32),
  ADD COLUMN IF NOT EXISTS "os_version" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "last_seen_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ(3);

CREATE INDEX IF NOT EXISTS "comm_mobile_device_registrations_school_user_active_idx"
  ON "comm_mobile_device_registrations"("school_id", "user_id", "is_active");
CREATE INDEX IF NOT EXISTS "comm_mobile_device_registrations_device_key_idx"
  ON "comm_mobile_device_registrations"("device_key_id");

-- Platform-wide version & maintenance policy
CREATE TABLE "mobile_app_version_policies" (
  "id" UUID NOT NULL,
  "platform" VARCHAR(16) NOT NULL,
  "release_channel" VARCHAR(24) NOT NULL,
  "api_version" VARCHAR(16) NOT NULL DEFAULT '1.0',
  "min_supported_version" VARCHAR(32) NOT NULL DEFAULT '0.1.0',
  "recommended_version" VARCHAR(32) NOT NULL DEFAULT '0.1.0',
  "latest_build_number" INTEGER NOT NULL DEFAULT 1,
  "maintenance_enabled" BOOLEAN NOT NULL DEFAULT false,
  "maintenance_message" VARCHAR(500),
  "affected_services" JSONB NOT NULL DEFAULT '[]',
  "updated_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "mobile_app_version_policies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "mobile_app_version_policies_platform_channel_key"
  ON "mobile_app_version_policies"("platform", "release_channel");

-- Tenant-scoped school mobile policy
CREATE TABLE "mobile_school_policies" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "accent_color_hex" VARCHAR(16),
  "dark_accent_color_hex" VARCHAR(16),
  "enabled_modules_json" JSONB NOT NULL DEFAULT '{}',
  "biometric_lock_allowed" BOOLEAN NOT NULL DEFAULT true,
  "offline_drafts_enabled" BOOLEAN NOT NULL DEFAULT true,
  "low_bandwidth_default" BOOLEAN NOT NULL DEFAULT false,
  "push_notifications_enabled" BOOLEAN NOT NULL DEFAULT true,
  "default_language" VARCHAR(16) NOT NULL DEFAULT 'en',
  "updated_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "mobile_school_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mobile_school_policies_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "mobile_school_policies_school_id_key" ON "mobile_school_policies"("school_id");
CREATE UNIQUE INDEX "mobile_school_policies_id_school_id_key" ON "mobile_school_policies"("id", "school_id");

-- Push delivery attempt ledger
CREATE TABLE "mobile_push_delivery_attempts" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "device_registration_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "notification_id" UUID,
  "category" VARCHAR(64) NOT NULL,
  "provider" VARCHAR(24) NOT NULL,
  "status" "MobilePushDeliveryStatus" NOT NULL DEFAULT 'QUEUED',
  "provider_message_id" VARCHAR(160),
  "error_code" VARCHAR(80),
  "error_message" VARCHAR(500),
  "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "mobile_push_delivery_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mobile_push_delivery_attempts_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mobile_push_delivery_attempts_device_reg_fkey"
    FOREIGN KEY ("device_registration_id", "school_id")
    REFERENCES "comm_mobile_device_registrations"("id", "school_id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "mobile_push_delivery_attempts_id_school_id_key"
  ON "mobile_push_delivery_attempts"("id", "school_id");
CREATE INDEX "mobile_push_delivery_attempts_school_user_attempted_idx"
  ON "mobile_push_delivery_attempts"("school_id", "user_id", "attempted_at");
CREATE INDEX "mobile_push_delivery_attempts_school_device_idx"
  ON "mobile_push_delivery_attempts"("school_id", "device_registration_id");

-- Idempotent offline draft synchronization log
CREATE TABLE "mobile_sync_operations" (
  "id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "device_key_id" VARCHAR(128) NOT NULL,
  "local_operation_id" VARCHAR(120) NOT NULL,
  "idempotency_key" VARCHAR(120) NOT NULL,
  "operation_type" VARCHAR(48) NOT NULL,
  "resource_type" VARCHAR(48) NOT NULL,
  "resource_id" VARCHAR(120) NOT NULL,
  "expected_version" INTEGER NOT NULL DEFAULT 0,
  "server_version" INTEGER,
  "status" "MobileSyncStatus" NOT NULL DEFAULT 'PENDING_SYNC',
  "error_code" VARCHAR(80),
  "error_message" VARCHAR(500),
  "client_created_at" TIMESTAMPTZ(3) NOT NULL,
  "synced_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "mobile_sync_operations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mobile_sync_operations_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mobile_sync_operations_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "mobile_sync_operations_id_school_id_key"
  ON "mobile_sync_operations"("id", "school_id");
CREATE UNIQUE INDEX "mobile_sync_operations_school_user_idempotency_key"
  ON "mobile_sync_operations"("school_id", "user_id", "idempotency_key");
CREATE INDEX "mobile_sync_operations_school_user_status_idx"
  ON "mobile_sync_operations"("school_id", "user_id", "status");

-- Mobile security events (refresh reuse, cross-tenant rejection, deep link violation)
CREATE TABLE "mobile_security_events" (
  "id" UUID NOT NULL,
  "school_id" UUID,
  "user_id" UUID,
  "session_id" UUID,
  "device_key_id" VARCHAR(128),
  "event_type" "MobileSecurityEventType" NOT NULL,
  "severity" VARCHAR(16) NOT NULL DEFAULT 'INFO',
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "ip_address" VARCHAR(64),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "mobile_security_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mobile_security_events_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "mobile_security_events_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "mobile_security_events_school_created_idx"
  ON "mobile_security_events"("school_id", "created_at");
CREATE INDEX "mobile_security_events_user_created_idx"
  ON "mobile_security_events"("user_id", "created_at");

-- Row Level Security (ENABLE + FORCE)
ALTER TABLE "mobile_app_version_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mobile_app_version_policies" FORCE ROW LEVEL SECURITY;

ALTER TABLE "mobile_school_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mobile_school_policies" FORCE ROW LEVEL SECURITY;

ALTER TABLE "mobile_push_delivery_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mobile_push_delivery_attempts" FORCE ROW LEVEL SECURITY;

ALTER TABLE "mobile_sync_operations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mobile_sync_operations" FORCE ROW LEVEL SECURITY;

ALTER TABLE "mobile_security_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mobile_security_events" FORCE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "mobile_app_version_policies_public_read"
  ON "mobile_app_version_policies" FOR SELECT
  USING (true);

CREATE POLICY "mobile_app_version_policies_platform_write"
  ON "mobile_app_version_policies" FOR ALL TO arclivo_platform_admin
  USING (true) WITH CHECK (true);

CREATE POLICY "mobile_app_version_policies_app_platform_context"
  ON "mobile_app_version_policies" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE POLICY "mobile_school_policies_tenant_isolation"
  ON "mobile_school_policies" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

CREATE POLICY "mobile_push_delivery_attempts_tenant_isolation"
  ON "mobile_push_delivery_attempts" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

CREATE POLICY "mobile_sync_operations_tenant_isolation"
  ON "mobile_sync_operations" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

CREATE POLICY "mobile_security_events_tenant_isolation"
  ON "mobile_security_events" FOR ALL TO arclivo_app
  USING (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR (
      "school_id" IS NULL
      AND "user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    OR "school_id" IS NULL
  );

CREATE POLICY "mobile_security_events_auth_insert"
  ON "mobile_security_events" FOR INSERT TO arclivo_auth
  WITH CHECK (true);

-- Grants
GRANT SELECT ON "mobile_app_version_policies" TO arclivo_app, arclivo_auth;
GRANT INSERT, UPDATE ON "mobile_app_version_policies" TO arclivo_app, arclivo_platform_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "mobile_school_policies",
  "mobile_push_delivery_attempts",
  "mobile_sync_operations",
  "mobile_security_events"
TO arclivo_app, arclivo_migrator;
GRANT INSERT ON "mobile_security_events" TO arclivo_auth;
GRANT SELECT ON
  "mobile_app_version_policies",
  "mobile_school_policies",
  "mobile_push_delivery_attempts",
  "mobile_sync_operations",
  "mobile_security_events"
TO arclivo_backup;

-- Register Phase 29 mobile governance permissions
INSERT INTO "permissions" (
  "id", "key", "display_name", "description", "module", "action",
  "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at"
) VALUES
  (gen_random_uuid(), 'platform.mobile.view', 'Platform Mobile View', 'Allows viewing mobile release policies, maintenance controls, and aggregate device health.', 'platform.mobile', 'view', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'platform.mobile.manage', 'Platform Mobile Manage', 'Allows updating mobile version support policies and maintenance mode notices.', 'platform.mobile', 'manage', ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.mobile.view', 'School Mobile View', 'Allows viewing school mobile settings, branding accents, and aggregate device registrations.', 'school.mobile', 'view', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.mobile.manage', 'School Mobile Manage', 'Allows configuring school mobile branding, enabled mobile modules, and push policies.', 'school.mobile', 'manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['PLATFORM'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" = 'SUPER_ADMIN' AND p."module" = 'platform.mobile'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN') AND p."module" = 'school.mobile'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
