-- Sales Executive Workspace: Prospects, Demo Requests, Extended Follow-ups,
-- School Onboarding Handoff & Sales Permission Activation

CREATE TYPE "SalesProspectStage" AS ENUM (
  'QUALIFIED',
  'DEMO_SCHEDULED',
  'DEMO_COMPLETED',
  'PROPOSAL_SENT',
  'NEGOTIATION',
  'WON',
  'LOST',
  'ON_HOLD'
);

CREATE TYPE "SalesDemoStatus" AS ENUM (
  'REQUESTED',
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'RESCHEDULED'
);

CREATE TYPE "SalesOnboardingStage" AS ENUM (
  'REQUIREMENTS_RECORDED',
  'SCHOOL_INFO_COLLECTED',
  'ADMINISTRATIVE_REVIEW',
  'PROVISIONING_PENDING',
  'SCHOOL_CONFIGURATION',
  'WEBSITE_PREPARATION',
  'TRAINING',
  'IMPLEMENTATION_COMPLETED'
);

CREATE TABLE "sales_prospects" (
  "id" UUID NOT NULL,
  "reference_code" VARCHAR(40) NOT NULL,
  "lead_id" UUID NOT NULL,
  "stage" "SalesProspectStage" NOT NULL DEFAULT 'QUALIFIED',
  "school_name" VARCHAR(160) NOT NULL,
  "contact_name" VARCHAR(120) NOT NULL,
  "contact_email" VARCHAR(254) NOT NULL,
  "contact_phone" VARCHAR(32) NOT NULL,
  "requirements_summary" VARCHAR(2000),
  "product_interests" TEXT[],
  "estimated_student_count" INTEGER,
  "estimated_branches" INTEGER NOT NULL DEFAULT 1,
  "selected_plan_code" VARCHAR(60),
  "selected_template_slug" VARCHAR(80),
  "target_timeline" VARCHAR(80),
  "notes" VARCHAR(2000),
  "assigned_to_user_id" UUID,
  "last_interaction_at" TIMESTAMPTZ(3),
  "next_follow_up_at" TIMESTAMPTZ(3),
  "converted_by_user_id" UUID,
  "converted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_prospects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_prospects_reference_code_key" UNIQUE ("reference_code"),
  CONSTRAINT "sales_prospects_lead_id_key" UNIQUE ("lead_id"),
  CONSTRAINT "sales_prospects_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "sales_prospects_assigned_to_user_id_stage_idx" ON "sales_prospects"("assigned_to_user_id", "stage");
CREATE INDEX "sales_prospects_stage_updated_at_idx" ON "sales_prospects"("stage", "updated_at");

CREATE TABLE "sales_demo_requests" (
  "id" UUID NOT NULL,
  "reference_code" VARCHAR(40) NOT NULL,
  "lead_id" UUID NOT NULL,
  "prospect_id" UUID,
  "assigned_to_user_id" UUID,
  "demo_type" VARCHAR(48) NOT NULL DEFAULT 'PLATFORM_WALKTHROUGH',
  "status" "SalesDemoStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  "requested_date" TIMESTAMPTZ(3),
  "preferred_time_slot" VARCHAR(60),
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  "confirmed_at" TIMESTAMPTZ(3),
  "rescheduled_from" TIMESTAMPTZ(3),
  "completed_at" TIMESTAMPTZ(3),
  "cancelled_at" TIMESTAMPTZ(3),
  "cancellation_reason" VARCHAR(500),
  "requirements_summary" VARCHAR(1500),
  "notes" VARCHAR(2000),
  "outcome_summary" VARCHAR(2000),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_demo_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_demo_requests_reference_code_key" UNIQUE ("reference_code"),
  CONSTRAINT "sales_demo_requests_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sales_demo_requests_prospect_id_fkey"
    FOREIGN KEY ("prospect_id") REFERENCES "sales_prospects"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "sales_demo_requests_assigned_to_user_id_status_requested_date_idx"
  ON "sales_demo_requests"("assigned_to_user_id", "status", "requested_date");
CREATE INDEX "sales_demo_requests_lead_id_created_at_idx" ON "sales_demo_requests"("lead_id", "created_at");
CREATE INDEX "sales_demo_requests_prospect_id_created_at_idx" ON "sales_demo_requests"("prospect_id", "created_at");

CREATE TABLE "sales_school_onboarding" (
  "id" UUID NOT NULL,
  "reference_code" VARCHAR(40) NOT NULL,
  "lead_id" UUID NOT NULL,
  "prospect_id" UUID,
  "school_id" UUID,
  "assigned_to_user_id" UUID,
  "stage" "SalesOnboardingStage" NOT NULL DEFAULT 'REQUIREMENTS_RECORDED',
  "responsible_department" VARCHAR(48) NOT NULL DEFAULT 'SALES',
  "school_name" VARCHAR(160) NOT NULL,
  "requirements_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "checklist_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "pending_requirements" VARCHAR(1500),
  "notes" VARCHAR(2000),
  "submitted_for_review_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_school_onboarding_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_school_onboarding_reference_code_key" UNIQUE ("reference_code"),
  CONSTRAINT "sales_school_onboarding_lead_id_key" UNIQUE ("lead_id"),
  CONSTRAINT "sales_school_onboarding_prospect_id_key" UNIQUE ("prospect_id"),
  CONSTRAINT "sales_school_onboarding_school_id_key" UNIQUE ("school_id"),
  CONSTRAINT "sales_school_onboarding_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sales_school_onboarding_prospect_id_fkey"
    FOREIGN KEY ("prospect_id") REFERENCES "sales_prospects"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "sales_school_onboarding_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "sales_school_onboarding_assigned_to_user_id_stage_idx"
  ON "sales_school_onboarding"("assigned_to_user_id", "stage");
CREATE INDEX "sales_school_onboarding_stage_updated_at_idx"
  ON "sales_school_onboarding"("stage", "updated_at");

-- Extend existing follow-up tasks and activity trail
ALTER TABLE "sales_follow_up_tasks"
  ADD COLUMN "prospect_id" UUID,
  ADD COLUMN "follow_up_type" VARCHAR(32) NOT NULL DEFAULT 'CALL',
  ADD COLUMN "priority" VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN "notes" VARCHAR(1000),
  ADD COLUMN "outcome_notes" VARCHAR(1000),
  ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "sales_follow_up_tasks"
  ADD CONSTRAINT "sales_follow_up_tasks_prospect_id_fkey"
    FOREIGN KEY ("prospect_id") REFERENCES "sales_prospects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "sales_follow_up_tasks_prospect_id_created_at_idx"
  ON "sales_follow_up_tasks"("prospect_id", "created_at");

ALTER TABLE "sales_lead_activities"
  ADD COLUMN "prospect_id" UUID,
  ADD COLUMN "demo_request_id" UUID,
  ADD COLUMN "onboarding_id" UUID;

ALTER TABLE "sales_lead_activities"
  ADD CONSTRAINT "sales_lead_activities_prospect_id_fkey"
    FOREIGN KEY ("prospect_id") REFERENCES "sales_prospects"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "sales_lead_activities_demo_request_id_fkey"
    FOREIGN KEY ("demo_request_id") REFERENCES "sales_demo_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "sales_lead_activities_onboarding_id_fkey"
    FOREIGN KEY ("onboarding_id") REFERENCES "sales_school_onboarding"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "sales_lead_activities_prospect_id_created_at_idx"
  ON "sales_lead_activities"("prospect_id", "created_at");
CREATE INDEX "sales_lead_activities_demo_request_id_created_at_idx"
  ON "sales_lead_activities"("demo_request_id", "created_at");
CREATE INDEX "sales_lead_activities_onboarding_id_created_at_idx"
  ON "sales_lead_activities"("onboarding_id", "created_at");

-- Row-Level Security enforcement
ALTER TABLE "sales_prospects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales_prospects" FORCE ROW LEVEL SECURITY;
ALTER TABLE "sales_demo_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales_demo_requests" FORCE ROW LEVEL SECURITY;
ALTER TABLE "sales_school_onboarding" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales_school_onboarding" FORCE ROW LEVEL SECURITY;

CREATE POLICY "sales_prospects_platform_only" ON "sales_prospects"
  FOR ALL TO arclivo_app
  USING (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '')
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');

CREATE POLICY "sales_demo_requests_platform_or_intake" ON "sales_demo_requests"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  )
  WITH CHECK (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  );

CREATE POLICY "sales_school_onboarding_platform_only" ON "sales_school_onboarding"
  FOR ALL TO arclivo_app
  USING (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '')
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');

-- Narrow application runtime table grants (preserving RLS and keeping non-owner non-BYPASSRLS role)
GRANT UPDATE ON "sales_follow_up_tasks" TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON "sales_prospects", "sales_demo_requests", "sales_school_onboarding" TO arclivo_app;

-- Activate newly implemented sales prospect & onboarding permissions and materialize existing role templates
UPDATE "permissions"
SET "status" = 'IMPLEMENTED', "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'platform.sales.view_prospects',
  'platform.sales.manage_prospects',
  'platform.sales.manage_onboarding'
)
  AND "status" = 'PLANNED';

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT
  gen_random_uuid(),
  role."id",
  permission."id",
  ARRAY['PLATFORM']::"AuthorizationScope"[]
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."key" IN (
    'platform.sales.view_prospects',
    'platform.sales.manage_prospects',
    'platform.sales.manage_onboarding'
  )
WHERE role."key" IN ('SALES_EXECUTIVE', 'SUPER_ADMIN')
  AND role."context" = 'PLATFORM'
  AND role."school_id" IS NULL
  AND role."is_system"
  AND role."is_active"
  AND permission."status" = 'IMPLEMENTED'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "scope_key" = 'PLATFORM';
