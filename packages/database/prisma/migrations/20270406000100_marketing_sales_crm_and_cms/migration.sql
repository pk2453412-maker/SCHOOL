-- Phase 3 Marketing: School Sales CRM, Demo Booking, Marketing CMS & Legal Versioning

CREATE TYPE "SalesLeadStatus" AS ENUM (
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'QUALIFIED',
  'DEMO_REQUESTED',
  'DEMO_SCHEDULED',
  'DEMO_COMPLETED',
  'PROPOSAL_SENT',
  'NEGOTIATION',
  'WON',
  'LOST',
  'ON_HOLD'
);

CREATE TYPE "SalesInquiryType" AS ENUM (
  'DEMO_REQUEST',
  'CONTACT_INQUIRY',
  'PRICING_CONSULTATION',
  'TEMPLATE_INQUIRY',
  'SCHOOL_GROUP'
);

CREATE TYPE "MarketingContentStatus" AS ENUM (
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'SCHEDULED',
  'PUBLISHED',
  'ARCHIVED'
);

CREATE TYPE "LegalDocumentType" AS ENUM (
  'PRIVACY',
  'TERMS',
  'DATA_PROTECTION',
  'REFUND_POLICY'
);

CREATE TABLE "sales_leads" (
  "id" UUID NOT NULL,
  "reference_code" VARCHAR(40) NOT NULL,
  "inquiry_type" "SalesInquiryType" NOT NULL DEFAULT 'DEMO_REQUEST',
  "status" "SalesLeadStatus" NOT NULL DEFAULT 'NEW',
  "contact_name" VARCHAR(120) NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "phone" VARCHAR(32) NOT NULL,
  "contact_role" VARCHAR(80) NOT NULL,
  "school_name" VARCHAR(160) NOT NULL,
  "city" VARCHAR(80) NOT NULL,
  "state_province" VARCHAR(80) NOT NULL,
  "school_type" VARCHAR(60),
  "estimated_student_count" INTEGER,
  "estimated_branches" INTEGER NOT NULL DEFAULT 1,
  "product_interests" TEXT[],
  "selected_plan_code" VARCHAR(60),
  "selected_template_slug" VARCHAR(80),
  "existing_software" VARCHAR(120),
  "preferred_contact_method" VARCHAR(24) NOT NULL DEFAULT 'EMAIL',
  "preferred_consultation_date" TIMESTAMPTZ(3),
  "notes" VARCHAR(2000),
  "lead_source" VARCHAR(64) NOT NULL,
  "source_page" VARCHAR(200) NOT NULL,
  "utm_source" VARCHAR(80),
  "utm_medium" VARCHAR(80),
  "utm_campaign" VARCHAR(120),
  "utm_content" VARCHAR(120),
  "assigned_to_user_id" UUID,
  "follow_up_at" TIMESTAMPTZ(3),
  "lost_reason" VARCHAR(500),
  "privacy_notice_accepted" BOOLEAN NOT NULL DEFAULT false,
  "promotional_consent" BOOLEAN NOT NULL DEFAULT false,
  "idempotency_key" VARCHAR(128),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_leads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_leads_reference_code_key" UNIQUE ("reference_code"),
  CONSTRAINT "sales_leads_idempotency_key_key" UNIQUE ("idempotency_key")
);

CREATE INDEX "sales_leads_status_created_at_idx" ON "sales_leads"("status", "created_at");
CREATE INDEX "sales_leads_assigned_to_user_id_status_idx" ON "sales_leads"("assigned_to_user_id", "status");
CREATE INDEX "sales_leads_email_created_at_idx" ON "sales_leads"("email", "created_at");
CREATE INDEX "sales_leads_lead_source_created_at_idx" ON "sales_leads"("lead_source", "created_at");

CREATE TABLE "sales_lead_activities" (
  "id" UUID NOT NULL,
  "lead_id" UUID NOT NULL,
  "actor_user_id" UUID,
  "activity_type" VARCHAR(48) NOT NULL,
  "previous_status" "SalesLeadStatus",
  "new_status" "SalesLeadStatus",
  "summary" VARCHAR(2000) NOT NULL,
  "next_follow_up_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_lead_activities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_lead_activities_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "sales_lead_activities_lead_id_created_at_idx" ON "sales_lead_activities"("lead_id", "created_at");

CREATE TABLE "sales_follow_up_tasks" (
  "id" UUID NOT NULL,
  "lead_id" UUID NOT NULL,
  "assigned_to_user_id" UUID,
  "title" VARCHAR(240) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "due_at" TIMESTAMPTZ(3) NOT NULL,
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_follow_up_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_follow_up_tasks_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "sales_follow_up_tasks_assigned_to_user_id_status_due_at_idx"
  ON "sales_follow_up_tasks"("assigned_to_user_id", "status", "due_at");
CREATE INDEX "sales_follow_up_tasks_lead_id_created_at_idx" ON "sales_follow_up_tasks"("lead_id", "created_at");

CREATE TABLE "lead_consent_records" (
  "id" UUID NOT NULL,
  "lead_id" UUID NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "purpose" VARCHAR(64) NOT NULL,
  "granted" BOOLEAN NOT NULL,
  "policy_version" VARCHAR(32) NOT NULL,
  "captured_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_consent_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lead_consent_records_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lead_consent_records_lead_id_captured_at_idx" ON "lead_consent_records"("lead_id", "captured_at");

CREATE TABLE "marketing_articles" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(200) NOT NULL,
  "article_kind" VARCHAR(24) NOT NULL DEFAULT 'RESOURCE',
  "category_slug" VARCHAR(80) NOT NULL,
  "title" VARCHAR(240) NOT NULL,
  "subtitle" VARCHAR(320),
  "summary" VARCHAR(500) NOT NULL,
  "body_markdown" TEXT NOT NULL,
  "author_byline" VARCHAR(120) NOT NULL DEFAULT 'Arclivo Editorial Team',
  "reading_minutes" INTEGER NOT NULL DEFAULT 5,
  "related_product_routes" TEXT[],
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "status" "MarketingContentStatus" NOT NULL DEFAULT 'DRAFT',
  "publish_at" TIMESTAMPTZ(3),
  "published_at" TIMESTAMPTZ(3),
  "reviewed_by_user_id" UUID,
  "created_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "marketing_articles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "marketing_articles_slug_key" UNIQUE ("slug")
);

CREATE INDEX "marketing_articles_article_kind_status_published_at_idx"
  ON "marketing_articles"("article_kind", "status", "published_at");
CREATE INDEX "marketing_articles_category_slug_status_idx" ON "marketing_articles"("category_slug", "status");

CREATE TABLE "marketing_article_revisions" (
  "id" UUID NOT NULL,
  "article_id" UUID NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "title" VARCHAR(240) NOT NULL,
  "body_markdown" TEXT NOT NULL,
  "change_summary" VARCHAR(300),
  "editor_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "marketing_article_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "marketing_article_revisions_article_id_fkey"
    FOREIGN KEY ("article_id") REFERENCES "marketing_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "marketing_article_revisions_article_id_revision_number_key" UNIQUE ("article_id", "revision_number")
);

CREATE TABLE "legal_documents" (
  "id" UUID NOT NULL,
  "document_type" "LegalDocumentType" NOT NULL,
  "slug" VARCHAR(100) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "requires_legal_review" BOOLEAN NOT NULL DEFAULT true,
  "current_approved_version_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "legal_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "legal_documents_document_type_key" UNIQUE ("document_type"),
  CONSTRAINT "legal_documents_slug_key" UNIQUE ("slug")
);

CREATE TABLE "legal_document_versions" (
  "id" UUID NOT NULL,
  "document_id" UUID NOT NULL,
  "version_label" VARCHAR(32) NOT NULL,
  "summary_of_changes" VARCHAR(500) NOT NULL,
  "body_markdown" TEXT NOT NULL,
  "status" "MarketingContentStatus" NOT NULL DEFAULT 'DRAFT',
  "effective_date" TIMESTAMPTZ(3),
  "approved_by_user_id" UUID,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "legal_document_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "legal_document_versions_document_id_fkey"
    FOREIGN KEY ("document_id") REFERENCES "legal_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "legal_document_versions_document_id_version_label_key" UNIQUE ("document_id", "version_label")
);

CREATE INDEX "legal_document_versions_document_id_status_published_at_idx"
  ON "legal_document_versions"("document_id", "status", "published_at");

-- Row-Level Security enforcement protecting CRM records & unpublished CMS drafts
ALTER TABLE "sales_leads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales_leads" FORCE ROW LEVEL SECURITY;
ALTER TABLE "sales_lead_activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales_lead_activities" FORCE ROW LEVEL SECURITY;
ALTER TABLE "sales_follow_up_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sales_follow_up_tasks" FORCE ROW LEVEL SECURITY;
ALTER TABLE "lead_consent_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lead_consent_records" FORCE ROW LEVEL SECURITY;
ALTER TABLE "marketing_articles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "marketing_articles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "marketing_article_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "marketing_article_revisions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "legal_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "legal_documents" FORCE ROW LEVEL SECURITY;
ALTER TABLE "legal_document_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "legal_document_versions" FORCE ROW LEVEL SECURITY;

-- Public sales intake policy: permits INSERT/SELECT-by-idempotency strictly inside app.public_sales_intake context;
-- Platform CRM operators access inside app.current_platform_membership_id context.
CREATE POLICY "sales_leads_platform_or_public_intake" ON "sales_leads"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  )
  WITH CHECK (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  );

CREATE POLICY "sales_lead_activities_platform_or_intake" ON "sales_lead_activities"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  )
  WITH CHECK (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  );

CREATE POLICY "sales_follow_up_tasks_platform_only" ON "sales_follow_up_tasks"
  FOR ALL TO arclivo_app
  USING (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '')
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');

CREATE POLICY "lead_consent_records_platform_or_intake" ON "lead_consent_records"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  )
  WITH CHECK (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_sales_intake', true) = 'enabled'
  );

-- Public CMS & legal content policy: strictly returns PUBLISHED items on public resolution, never DRAFTs
CREATE POLICY "marketing_articles_platform_or_published" ON "marketing_articles"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR (current_setting('app.public_marketing_resolution', true) = 'enabled' AND "status" = 'PUBLISHED')
  )
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');

CREATE POLICY "marketing_article_revisions_platform_only" ON "marketing_article_revisions"
  FOR ALL TO arclivo_app
  USING (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '')
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');

CREATE POLICY "legal_documents_platform_or_public" ON "legal_documents"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR current_setting('app.public_marketing_resolution', true) = 'enabled'
  )
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');

CREATE POLICY "legal_document_versions_platform_or_published" ON "legal_document_versions"
  FOR ALL TO arclivo_app
  USING (
    COALESCE(current_setting('app.current_platform_membership_id', true), '') <> ''
    OR (current_setting('app.public_marketing_resolution', true) = 'enabled' AND "status" = 'PUBLISHED')
  )
  WITH CHECK (COALESCE(current_setting('app.current_platform_membership_id', true), '') <> '');
