CREATE TYPE "UserStatus" AS ENUM ('INVITED', 'PENDING_VERIFICATION', 'ACTIVE', 'LOCKED', 'SUSPENDED', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "SchoolMembershipType" AS ENUM ('SCHOOL_OWNER', 'SCHOOL_EMPLOYEE', 'STUDENT', 'PARENT');
CREATE TYPE "SchoolMembershipStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "PlatformMembershipType" AS ENUM ('SUPER_ADMIN', 'PLATFORM_ADMIN', 'WEBSITE_DESIGNER', 'SUPPORT_EXECUTIVE', 'SALES_EXECUTIVE', 'BILLING_MANAGER');
CREATE TYPE "PlatformMembershipStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "CredentialStatus" AS ENUM ('ACTIVE', 'LOCKED', 'RESET_REQUIRED', 'DISABLED');
CREATE TYPE "AuthenticationLevel" AS ENUM ('PASSWORD', 'TWO_FACTOR', 'REAUTHENTICATED');
CREATE TYPE "AuthDeviceType" AS ENUM ('WEB', 'ANDROID', 'IOS');
CREATE TYPE "AuthChallengeStatus" AS ENUM ('PENDING', 'VERIFIED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "AuthChallengePurpose" AS ENUM ('TWO_FACTOR', 'PASSWORD_RESET', 'EMAIL_VERIFICATION', 'PHONE_VERIFICATION', 'REAUTHENTICATION');
CREATE TYPE "AuthVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'EXPIRED', 'CANCELLED');

CREATE TABLE "users" (
  "id" UUID NOT NULL,
  "first_name" VARCHAR(100),
  "last_name" VARCHAR(100),
  "display_name" VARCHAR(200) NOT NULL,
  "email" VARCHAR(254),
  "normalized_email" VARCHAR(254),
  "phone" VARCHAR(40),
  "normalized_phone" VARCHAR(32),
  "email_verified_at" TIMESTAMPTZ(3),
  "phone_verified_at" TIMESTAMPTZ(3),
  "avatar_file_id" UUID,
  "status" "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "preferred_language" VARCHAR(16) NOT NULL DEFAULT 'en',
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
  "last_login_at" TIMESTAMPTZ(3),
  "password_changed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  "archived_at" TIMESTAMPTZ(3),
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_normalized_email_key" UNIQUE ("normalized_email"),
  CONSTRAINT "users_normalized_phone_key" UNIQUE ("normalized_phone")
);
CREATE INDEX "users_email_status_idx" ON "users" ("normalized_email", "status");

CREATE TABLE "auth_credentials" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "password_algorithm" VARCHAR(40) NOT NULL DEFAULT 'argon2id',
  "credential_status" "CredentialStatus" NOT NULL DEFAULT 'ACTIVE',
  "reset_required" BOOLEAN NOT NULL DEFAULT false,
  "failed_attempts" INTEGER NOT NULL DEFAULT 0,
  "locked_until" TIMESTAMPTZ(3),
  "last_failed_at" TIMESTAMPTZ(3),
  "password_changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "auth_credentials_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auth_credentials_user_id_key" UNIQUE ("user_id"),
  CONSTRAINT "auth_credentials_failed_attempts_check" CHECK ("failed_attempts" >= 0),
  CONSTRAINT "auth_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "school_memberships" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "school_username" VARCHAR(100),
  "normalized_school_username" VARCHAR(100),
  "membership_type" "SchoolMembershipType" NOT NULL,
  "status" "SchoolMembershipStatus" NOT NULL DEFAULT 'INVITED',
  "joined_at" TIMESTAMPTZ(3),
  "invited_by_user_id" UUID,
  "suspended_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "school_memberships_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_memberships_user_school_key" UNIQUE ("user_id", "school_id"),
  CONSTRAINT "school_memberships_school_username_key" UNIQUE ("school_id", "normalized_school_username"),
  CONSTRAINT "school_memberships_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "school_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "school_memberships_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "school_memberships_invited_by_fkey" FOREIGN KEY ("invited_by_user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "school_memberships_school_status_idx" ON "school_memberships" ("school_id", "status");

CREATE TABLE "branch_memberships" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "membership_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "branch_memberships_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "branch_memberships_membership_branch_key" UNIQUE ("membership_id", "branch_id"),
  CONSTRAINT "branch_memberships_id_school_id_key" UNIQUE ("id", "school_id"),
  CONSTRAINT "branch_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "branch_memberships_membership_school_fkey" FOREIGN KEY ("membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "branch_memberships_branch_school_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches" ("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "branch_memberships_one_primary_per_membership" ON "branch_memberships" ("membership_id") WHERE "is_primary" AND "is_active";
CREATE INDEX "branch_memberships_school_active_idx" ON "branch_memberships" ("school_id", "is_active");

CREATE TABLE "platform_memberships" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "type" "PlatformMembershipType" NOT NULL,
  "status" "PlatformMembershipStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "platform_memberships_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_memberships_user_type_key" UNIQUE ("user_id", "type"),
  CONSTRAINT "platform_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "auth_devices" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "device_type" "AuthDeviceType" NOT NULL,
  "device_name" VARCHAR(100),
  "device_key_id" VARCHAR(128) NOT NULL,
  "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auth_devices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auth_devices_device_key_id_key" UNIQUE ("device_key_id"),
  CONSTRAINT "auth_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "auth_devices_user_last_seen_idx" ON "auth_devices" ("user_id", "last_seen_at");

CREATE TABLE "auth_sessions" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID,
  "active_membership_id" UUID,
  "active_branch_id" UUID,
  "device_id" UUID,
  "token_hash" CHAR(64) NOT NULL,
  "refresh_token_hash" CHAR(64),
  "authentication_level" "AuthenticationLevel" NOT NULL DEFAULT 'PASSWORD',
  "two_factor_verified_at" TIMESTAMPTZ(3),
  "ip_address" VARCHAR(64),
  "user_agent" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_activity_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "absolute_expires_at" TIMESTAMPTZ(3) NOT NULL,
  "revoked_at" TIMESTAMPTZ(3),
  "revocation_reason" VARCHAR(100),
  CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auth_sessions_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "auth_sessions_refresh_token_hash_key" UNIQUE ("refresh_token_hash"),
  CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "auth_sessions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "auth_sessions_membership_school_fkey" FOREIGN KEY ("active_membership_id", "school_id") REFERENCES "school_memberships" ("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "auth_sessions_branch_school_fkey" FOREIGN KEY ("active_branch_id", "school_id") REFERENCES "branch_memberships" ("id", "school_id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "auth_sessions_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "auth_devices" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "auth_sessions_user_revoked_idx" ON "auth_sessions" ("user_id", "revoked_at");
CREATE INDEX "auth_sessions_school_revoked_idx" ON "auth_sessions" ("school_id", "revoked_at");

CREATE TABLE "auth_challenges" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "school_id" UUID,
  "purpose" "AuthChallengePurpose" NOT NULL,
  "token_hash" CHAR(64) NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}',
  "status" "AuthChallengeStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "verified_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auth_challenges_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auth_challenges_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "auth_challenges_attempts_check" CHECK ("attempts" >= 0),
  CONSTRAINT "auth_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "auth_challenges_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "auth_challenges_user_status_expiry_idx" ON "auth_challenges" ("user_id", "status", "expires_at");

CREATE TABLE "auth_verifications" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "identifier" VARCHAR(254) NOT NULL,
  "purpose" "AuthChallengePurpose" NOT NULL,
  "token_hash" CHAR(64) NOT NULL,
  "status" "AuthVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "verified_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auth_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auth_verifications_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "auth_verifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "auth_verifications_identifier_status_expiry_idx" ON "auth_verifications" ("identifier", "status", "expires_at");

CREATE TABLE "two_factor_methods" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "encrypted_secret" TEXT NOT NULL,
  "backup_codes_hash" JSONB NOT NULL DEFAULT '[]',
  "last_verified_at" TIMESTAMPTZ(3),
  "is_enabled" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "two_factor_methods_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "two_factor_methods_user_id_key" UNIQUE ("user_id"),
  CONSTRAINT "two_factor_methods_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_credentials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_devices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_verifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "two_factor_methods" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "branch_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_challenges" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'arclivo_auth') THEN
    CREATE ROLE arclivo_auth NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'arclivo_auth'
      AND (rolsuper OR rolbypassrls OR rolcanlogin)
  ) THEN
    RAISE EXCEPTION 'arclivo_auth must be a non-login, non-superuser, non-BYPASSRLS role';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO arclivo_auth;
GRANT SELECT ON "users", "auth_credentials", "school_memberships", "branch_memberships",
  "platform_memberships", "auth_devices", "auth_verifications", "two_factor_methods",
  "schools", "domains", "branches", "academic_sessions" TO arclivo_auth;
GRANT SELECT, INSERT, UPDATE ON "auth_sessions", "auth_challenges" TO arclivo_auth;
GRANT INSERT, UPDATE ON "users", "auth_credentials", "school_memberships",
  "auth_verifications", "auth_devices" TO arclivo_auth;
GRANT INSERT ON "audit_logs" TO arclivo_auth;

CREATE POLICY "auth_resolver_users" ON "users" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_credentials" ON "auth_credentials" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_platform" ON "platform_memberships" FOR SELECT TO arclivo_auth USING (true);
CREATE POLICY "auth_resolver_devices" ON "auth_devices" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_verifications" ON "auth_verifications" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_two_factor" ON "two_factor_methods" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_school_memberships" ON "school_memberships" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_branch_memberships" ON "branch_memberships" FOR SELECT TO arclivo_auth USING (true);
CREATE POLICY "auth_resolver_sessions" ON "auth_sessions" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_challenges" ON "auth_challenges" FOR ALL TO arclivo_auth USING (true) WITH CHECK (true);
CREATE POLICY "auth_resolver_schools" ON "schools" FOR SELECT TO arclivo_auth USING (status IN ('TRIAL', 'ACTIVE', 'PENDING'));
CREATE POLICY "auth_resolver_domains" ON "domains" FOR SELECT TO arclivo_auth
  USING ("is_active" AND ("verification_status" = 'VERIFIED' OR "type" = 'PLATFORM_SUBDOMAIN'));
CREATE POLICY "auth_resolver_branches" ON "branches" FOR SELECT TO arclivo_auth USING ("is_active");

GRANT SELECT, INSERT, UPDATE ON "auth_sessions", "auth_devices", "auth_challenges" TO arclivo_app;
GRANT SELECT ON "users", "school_memberships", "branch_memberships", "platform_memberships",
  "auth_verifications", "two_factor_methods" TO arclivo_app;

ALTER TABLE "users" FORCE ROW LEVEL SECURITY;
ALTER TABLE "auth_credentials" FORCE ROW LEVEL SECURITY;
ALTER TABLE "platform_memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "auth_devices" FORCE ROW LEVEL SECURITY;
ALTER TABLE "auth_verifications" FORCE ROW LEVEL SECURITY;
ALTER TABLE "two_factor_methods" FORCE ROW LEVEL SECURITY;
ALTER TABLE "school_memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "branch_memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "auth_sessions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "auth_challenges" FORCE ROW LEVEL SECURITY;

CREATE POLICY "app_school_memberships" ON "school_memberships" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_branch_memberships" ON "branch_memberships" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_auth_sessions" ON "auth_sessions" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_auth_challenges" ON "auth_challenges" FOR ALL TO arclivo_app
  USING ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK ("school_id" = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "app_users_self" ON "users" FOR SELECT TO arclivo_app
  USING ("id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);
CREATE POLICY "auth_resolver_audit_insert" ON "audit_logs" FOR INSERT TO arclivo_auth
  WITH CHECK (true);
