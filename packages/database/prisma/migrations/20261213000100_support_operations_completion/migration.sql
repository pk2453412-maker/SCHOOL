ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'SUPPORT';

CREATE TYPE "MaintenanceStatus" AS ENUM ('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED');

CREATE TABLE "support_sla_policies" (
  "id" UUID NOT NULL,
  "key" VARCHAR(80) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "priority" "SupportPriority" NOT NULL,
  "first_response_minutes" INTEGER NOT NULL,
  "resolution_minutes" INTEGER NOT NULL,
  "business_timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_sla_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_sla_policies_key_key" UNIQUE ("key")
);
CREATE UNIQUE INDEX "support_sla_policies_priority_is_active_key" ON "support_sla_policies"("priority","is_active");

CREATE TABLE "support_response_templates" (
  "id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "category_key" VARCHAR(80),
  "body" TEXT NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_response_templates_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "support_response_templates_category_is_active_idx" ON "support_response_templates"("category_key","is_active");

CREATE TABLE "ticket_escalations" (
  "id" UUID NOT NULL,
  "ticket_id" UUID NOT NULL,
  "school_id" UUID NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "escalated_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_escalations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_escalations_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ticket_escalations_ticket_reason_created_key" ON "ticket_escalations"("ticket_id","reason","created_at");
CREATE INDEX "ticket_escalations_lookup_idx" ON "ticket_escalations"("school_id","ticket_id","created_at");

CREATE TABLE "maintenance_schedules" (
  "id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT NOT NULL,
  "affected_services" TEXT[] NOT NULL,
  "planned_start" TIMESTAMPTZ(3) NOT NULL,
  "planned_end" TIMESTAMPTZ(3) NOT NULL,
  "expected_impact" VARCHAR(500) NOT NULL,
  "public_visible" BOOLEAN NOT NULL DEFAULT false,
  "status" "MaintenanceStatus" NOT NULL DEFAULT 'SCHEDULED',
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "maintenance_schedules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "maintenance_schedules_status_start_idx" ON "maintenance_schedules"("status","planned_start");

CREATE TABLE "service_health_snapshots" (
  "id" UUID NOT NULL,
  "service_key" VARCHAR(80) NOT NULL,
  "state" VARCHAR(32) NOT NULL,
  "source" VARCHAR(80) NOT NULL,
  "measured_at" TIMESTAMPTZ(3) NOT NULL,
  "safe_detail" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_health_snapshots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "service_health_snapshots_lookup_idx" ON "service_health_snapshots"("service_key","measured_at");

ALTER TABLE "ticket_escalations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ticket_escalations_tenant_access" ON "ticket_escalations" FOR ALL TO arclivo_app
  USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid)
  WITH CHECK (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY "ticket_escalations_platform_access" ON "ticket_escalations" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

ALTER TABLE "support_sla_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_response_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "maintenance_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "service_health_snapshots" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "support_sla_platform_access" ON "support_sla_policies" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "support_templates_platform_access" ON "support_response_templates" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "maintenance_platform_access" ON "maintenance_schedules" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "health_platform_access" ON "service_health_snapshots" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

GRANT SELECT,INSERT,UPDATE ON
  "support_sla_policies","support_response_templates","ticket_escalations",
  "maintenance_schedules","service_health_snapshots"
TO arclivo_app;

CREATE POLICY "support_public_knowledge" ON "knowledge_base_articles" FOR SELECT TO arclivo_app
  USING (
    "audience" = 'PUBLIC'
    AND "status" = 'PUBLISHED'
    AND "published_at" IS NOT NULL
    AND NULLIF(current_setting('app.public_kb_resolution', true), '') = 'enabled'
  );
