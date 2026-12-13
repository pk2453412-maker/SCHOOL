ALTER TYPE "DomainType" ADD VALUE IF NOT EXISTS 'DOMAIN_ALIAS';
ALTER TYPE "DomainVerificationStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE "DomainVerificationStatus" ADD VALUE IF NOT EXISTS 'REVOKED';
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'NOT_CONFIGURED';
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'ISSUING';
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'ACTIVE';
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'RENEWING';
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'EXPIRING';
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

CREATE TYPE "DomainLifecycleStatus" AS ENUM ('PENDING','ACTIVE','DISABLED','ARCHIVED');
CREATE TYPE "DomainDnsStatus" AS ENUM ('UNKNOWN','PENDING','CONFIGURED','MISCONFIGURED','UNAVAILABLE');
CREATE TYPE "DomainRoutingStatus" AS ENUM ('DISABLED','PENDING','ACTIVE','ERROR');
CREATE TYPE "DomainHealthStatus" AS ENUM ('HEALTHY','PENDING','DEGRADED','MISCONFIGURED','UNAVAILABLE','UNKNOWN');
CREATE TYPE "DomainChallengeStatus" AS ENUM ('PENDING','VERIFIED','EXPIRED','REVOKED','FAILED');
CREATE TYPE "DomainProvisioningStatus" AS ENUM ('PENDING','PROCESSING','COMPLETED','FAILED','CANCELLED');

ALTER TABLE "domains"
  ADD COLUMN "normalized_hostname" VARCHAR(253),
  ADD COLUMN "lifecycle_status" "DomainLifecycleStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "dns_status" "DomainDnsStatus" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "routing_status" "DomainRoutingStatus" NOT NULL DEFAULT 'DISABLED',
  ADD COLUMN "redirect_to_primary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "activated_at" TIMESTAMPTZ(3),
  ADD COLUMN "last_checked_at" TIMESTAMPTZ(3),
  ADD COLUMN "last_successful_check_at" TIMESTAMPTZ(3),
  ADD COLUMN "disabled_at" TIMESTAMPTZ(3),
  ADD COLUMN "archived_at" TIMESTAMPTZ(3);

UPDATE "domains"
SET "normalized_hostname" = lower(regexp_replace("hostname", '\.$', '', 'g'));

ALTER TABLE "domains"
  ALTER COLUMN "normalized_hostname" SET NOT NULL,
  ADD CONSTRAINT "domains_normalized_hostname_key" UNIQUE ("normalized_hostname"),
  ADD CONSTRAINT "domains_id_school_id_key" UNIQUE ("id","school_id"),
  ADD CONSTRAINT "domains_normalized_hostname_check"
    CHECK (
      char_length("normalized_hostname") BETWEEN 3 AND 253
      AND "normalized_hostname" ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$'
      AND "normalized_hostname" NOT LIKE '%.localhost'
    );

CREATE INDEX "domains_school_lifecycle_idx" ON "domains"("school_id","lifecycle_status");
CREATE INDEX "domains_health_idx" ON "domains"("dns_status","certificate_status","routing_status");

CREATE TABLE "domain_verification_challenges" (
  "id" UUID NOT NULL,
  "domain_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "hostname" VARCHAR(253) NOT NULL,
  "record_name" VARCHAR(253) NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "status" "DomainChallengeStatus" NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "verified_at" TIMESTAMPTZ(3),
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "last_attempt_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "domain_verification_challenges_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domain_verification_challenges_domain_fkey"
    FOREIGN KEY ("domain_id","school_id") REFERENCES "domains"("id","school_id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "domain_verification_challenges_hash_check"
    CHECK ("token_hash" ~ '^[a-f0-9]{64}$')
);
CREATE INDEX "domain_verification_challenges_lookup_idx"
  ON "domain_verification_challenges"("school_id","domain_id","status","expires_at");

CREATE TABLE "domain_dns_checks" (
  "id" UUID NOT NULL,
  "domain_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "hostname" VARCHAR(253) NOT NULL,
  "status" "DomainDnsStatus" NOT NULL,
  "record_type" VARCHAR(16) NOT NULL,
  "observed_values" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "expected_values" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "diagnostic_code" VARCHAR(100),
  "checked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "domain_dns_checks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domain_dns_checks_domain_fkey"
    FOREIGN KEY ("domain_id","school_id") REFERENCES "domains"("id","school_id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "domain_dns_checks_lookup_idx" ON "domain_dns_checks"("school_id","domain_id","checked_at");

CREATE TABLE "domain_certificates" (
  "id" UUID NOT NULL,
  "domain_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "certificate_id" VARCHAR(128),
  "fingerprint" VARCHAR(128),
  "covered_hostnames" TEXT[] NOT NULL,
  "issued_at" TIMESTAMPTZ(3),
  "expires_at" TIMESTAMPTZ(3),
  "last_renewal_at" TIMESTAMPTZ(3),
  "renewal_status" VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
  "last_verification_at" TIMESTAMPTZ(3),
  "safe_error_code" VARCHAR(100),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "domain_certificates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domain_certificates_domain_key" UNIQUE ("domain_id"),
  CONSTRAINT "domain_certificates_domain_fkey"
    FOREIGN KEY ("domain_id","school_id") REFERENCES "domains"("id","school_id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "domain_certificates_expiry_idx" ON "domain_certificates"("school_id","expires_at");

CREATE TABLE "domain_lifecycle_events" (
  "id" UUID NOT NULL,
  "domain_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "actor_id" UUID,
  "action" VARCHAR(80) NOT NULL,
  "from_status" VARCHAR(32),
  "to_status" VARCHAR(32),
  "reason" VARCHAR(500),
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "domain_lifecycle_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domain_lifecycle_events_domain_fkey"
    FOREIGN KEY ("domain_id","school_id") REFERENCES "domains"("id","school_id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "domain_lifecycle_events_lookup_idx" ON "domain_lifecycle_events"("school_id","domain_id","created_at");

CREATE TABLE "domain_provisioning_jobs" (
  "id" UUID NOT NULL,
  "domain_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "job_key" VARCHAR(128) NOT NULL,
  "operation" VARCHAR(80) NOT NULL,
  "status" "DomainProvisioningStatus" NOT NULL DEFAULT 'PENDING',
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "started_at" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "safe_error_code" VARCHAR(100),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "domain_provisioning_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domain_provisioning_jobs_unique" UNIQUE ("domain_id","operation","job_key"),
  CONSTRAINT "domain_provisioning_jobs_domain_fkey"
    FOREIGN KEY ("domain_id","school_id") REFERENCES "domains"("id","school_id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "domain_provisioning_jobs_lookup_idx" ON "domain_provisioning_jobs"("school_id","status","created_at");

CREATE TABLE "domain_health_snapshots" (
  "id" UUID NOT NULL,
  "domain_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "status" "DomainHealthStatus" NOT NULL,
  "dns_status" "DomainDnsStatus" NOT NULL,
  "certificate_status" "CertificateStatus" NOT NULL,
  "routing_status" "DomainRoutingStatus" NOT NULL,
  "https_verified" BOOLEAN NOT NULL,
  "diagnostic_code" VARCHAR(100),
  "checked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "domain_health_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "domain_health_snapshots_domain_fkey"
    FOREIGN KEY ("domain_id","school_id") REFERENCES "domains"("id","school_id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "domain_health_snapshots_lookup_idx" ON "domain_health_snapshots"("school_id","domain_id","checked_at");

ALTER TABLE "domain_verification_challenges" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domain_dns_checks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domain_certificates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domain_lifecycle_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domain_provisioning_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domain_health_snapshots" ENABLE ROW LEVEL SECURITY;

GRANT SELECT,INSERT,UPDATE ON
  "domain_verification_challenges","domain_dns_checks","domain_certificates",
  "domain_lifecycle_events","domain_provisioning_jobs","domain_health_snapshots"
TO arclivo_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON
  "domain_verification_challenges","domain_dns_checks","domain_certificates",
  "domain_lifecycle_events","domain_provisioning_jobs","domain_health_snapshots"
TO arclivo_migrator;

DO $$
DECLARE tenant_table TEXT;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'domain_verification_challenges','domain_dns_checks','domain_certificates',
    'domain_lifecycle_events','domain_provisioning_jobs','domain_health_snapshots'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      tenant_table || '_tenant_access', tenant_table
    );
  END LOOP;
END $$;

CREATE POLICY "domains_platform_read"
  ON "domains" FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL
    OR school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
  );

CREATE POLICY "domains_public_resolution"
  ON "domains" FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.public_domain_resolution', true), '') = 'enabled'
    AND "is_active" = true
    AND "lifecycle_status" = 'ACTIVE'
    AND "routing_status" = 'ACTIVE'
  );

CREATE POLICY "schools_public_resolution"
  ON "schools" FOR SELECT TO arclivo_app
  USING (NULLIF(current_setting('app.public_domain_resolution', true), '') = 'enabled');

CREATE FUNCTION prevent_domain_lifecycle_mutation()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  RAISE EXCEPTION 'Domain lifecycle events are append-only';
END;
$$;
REVOKE ALL ON FUNCTION prevent_domain_lifecycle_mutation() FROM PUBLIC;
CREATE TRIGGER "domain_lifecycle_events_append_only"
BEFORE UPDATE OR DELETE ON "domain_lifecycle_events"
FOR EACH ROW EXECUTE FUNCTION prevent_domain_lifecycle_mutation();

INSERT INTO "permissions" (
  "id","key","display_name","description","module","action","allowed_scopes","contexts","risk","delegable","status","created_at","updated_at"
) VALUES
  (gen_random_uuid(),'platform.domains.create','Platform Domains Create','Allows reserving a school custom domain.','platform.domains','create',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.verify','Platform Domains Verify','Allows triggering domain ownership and DNS verification.','platform.domains','verify',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.activate','Platform Domains Activate','Allows activating a verified domain route.','platform.domains','activate',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.disable','Platform Domains Disable','Allows disabling an active domain route.','platform.domains','disable',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.disconnect','Platform Domains Disconnect','Allows authorized domain disconnection.','platform.domains','disconnect',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.transfer','Platform Domains Transfer','Allows reviewed domain ownership transfer.','platform.domains','transfer',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'PLANNED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.monitor','Platform Domains Monitor','Allows viewing domain health and certificate monitoring.','platform.domains','monitor',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'platform.domains.manage_certificates','Platform Domains Manage Certificates','Allows authorized certificate lifecycle operations.','platform.domains','manage_certificates',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'PLANNED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.domains.view','School Domains View','Allows viewing domains owned by the verified school.','school.domains','view',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.domains.connect','School Domains Connect','Allows an authorized school owner to reserve a custom domain.','school.domains','connect',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.domains.verify','School Domains Verify','Allows an authorized school owner to verify domain ownership.','school.domains','verify',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.domains.manage','School Domains Manage','Allows managing the verified school domain configuration.','school.domains','manage',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.domains.set_primary','School Domains Set Primary','Allows selecting a verified primary domain.','school.domains','set_primary',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'school.domains.disconnect','School Domains Disconnect','Allows disconnecting a school-owned domain.','school.domains','disconnect',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'CRITICAL'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "display_name"=EXCLUDED."display_name","description"=EXCLUDED."description","module"=EXCLUDED."module",
  "action"=EXCLUDED."action","allowed_scopes"=EXCLUDED."allowed_scopes","contexts"=EXCLUDED."contexts",
  "risk"=EXCLUDED."risk","delegable"=EXCLUDED."delegable","status"=EXCLUDED."status","updated_at"=CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(),role."id",permission."id",ARRAY['PLATFORM'::"AuthorizationScope"],CURRENT_TIMESTAMP
FROM "roles" role
JOIN "permissions" permission ON permission."key" IN (
  'platform.domains.create','platform.domains.verify','platform.domains.manage','platform.domains.activate',
  'platform.domains.disable','platform.domains.disconnect','platform.domains.monitor'
) WHERE role."key"='SUPER_ADMIN' AND role."context"='PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(),role."id",permission."id",ARRAY['SCHOOL'::"AuthorizationScope"],CURRENT_TIMESTAMP
FROM "roles" role
JOIN "permissions" permission ON permission."key" IN (
  'school.domains.view','school.domains.connect','school.domains.verify','school.domains.manage',
  'school.domains.set_primary','school.domains.disconnect'
) WHERE role."key"='SCHOOL_OWNER' AND role."context"='SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version"="version"+1,"updated_at"=CURRENT_TIMESTAMP
WHERE "context"='PLATFORM' AND "scope_key"='PLATFORM';
