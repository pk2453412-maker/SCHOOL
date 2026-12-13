CREATE TYPE "SupportTicketStatus" AS ENUM ('NEW','OPEN','IN_PROGRESS','WAITING_FOR_CUSTOMER','WAITING_FOR_INTERNAL_TEAM','ESCALATED','RESOLVED','CLOSED','REOPENED','CANCELLED');
CREATE TYPE "SupportPriority" AS ENUM ('LOW','MEDIUM','HIGH','URGENT');
CREATE TYPE "SupportTicketSource" AS ENUM ('SCHOOL_PORTAL','PLATFORM','EMAIL','PHONE','API','SYSTEM');
CREATE TYPE "SupportAuthorType" AS ENUM ('CUSTOMER','SUPPORT','SYSTEM');
CREATE TYPE "SupportMessageVisibility" AS ENUM ('PUBLIC','INTERNAL');
CREATE TYPE "IncidentStatus" AS ENUM ('INVESTIGATING','IDENTIFIED','MONITORING','RESOLVED');
CREATE TYPE "IncidentSeverity" AS ENUM ('MINOR','MAJOR','CRITICAL');
CREATE TYPE "AnnouncementStatus" AS ENUM ('DRAFT','SCHEDULED','PUBLISHED','EXPIRED','CANCELLED');
CREATE TYPE "FeatureRequestStatus" AS ENUM ('SUBMITTED','UNDER_REVIEW','PLANNED','IN_DEVELOPMENT','COMPLETED','DECLINED','DUPLICATE');

CREATE TABLE "support_ticket_categories" (
  "id" UUID NOT NULL, "key" VARCHAR(80) NOT NULL, "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500), "priority" "SupportPriority" NOT NULL DEFAULT 'MEDIUM',
  "sort_order" INTEGER NOT NULL DEFAULT 0, "is_active" BOOLEAN NOT NULL DEFAULT true,
  "is_planned" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_ticket_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_ticket_categories_key_key" UNIQUE ("key")
);

CREATE TABLE "support_teams" (
  "id" UUID NOT NULL, "key" VARCHAR(80) NOT NULL, "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500), "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_teams_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_teams_key_key" UNIQUE ("key")
);

CREATE TABLE "support_tickets" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "branch_id" UUID,
  "ticket_number" VARCHAR(32) NOT NULL, "created_by_user_id" UUID NOT NULL,
  "subject" VARCHAR(200) NOT NULL, "description" TEXT NOT NULL,
  "category_id" UUID NOT NULL, "priority" "SupportPriority" NOT NULL DEFAULT 'MEDIUM',
  "status" "SupportTicketStatus" NOT NULL DEFAULT 'NEW',
  "source" "SupportTicketSource" NOT NULL DEFAULT 'SCHOOL_PORTAL',
  "assigned_team_id" UUID, "assigned_platform_membership_id" UUID,
  "related_resource_ref" VARCHAR(128), "first_response_at" TIMESTAMPTZ(3),
  "resolution_at" TIMESTAMPTZ(3), "last_activity_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closed_at" TIMESTAMPTZ(3), "cancelled_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_tickets_ticket_number_key" UNIQUE ("ticket_number"),
  CONSTRAINT "support_tickets_id_school_key" UNIQUE ("id","school_id"),
  CONSTRAINT "support_tickets_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_tickets_branch_fkey" FOREIGN KEY ("branch_id","school_id") REFERENCES "branches"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_tickets_category_fkey" FOREIGN KEY ("category_id") REFERENCES "support_ticket_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_tickets_team_fkey" FOREIGN KEY ("assigned_team_id") REFERENCES "support_teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "support_tickets_school_status_priority_activity_idx" ON "support_tickets"("school_id","status","priority","last_activity_at");
CREATE INDEX "support_tickets_assigned_status_idx" ON "support_tickets"("assigned_platform_membership_id","status");

CREATE TABLE "ticket_messages" (
  "id" UUID NOT NULL, "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "author_id" UUID NOT NULL, "author_type" "SupportAuthorType" NOT NULL,
  "visibility" "SupportMessageVisibility" NOT NULL DEFAULT 'PUBLIC',
  "body" TEXT NOT NULL, "delivered_state" VARCHAR(32) NOT NULL DEFAULT 'PERSISTED',
  "edited_at" TIMESTAMPTZ(3), "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_messages_id_ticket_id_key" UNIQUE ("id","ticket_id"),
  CONSTRAINT "ticket_messages_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ticket_messages_lookup_idx" ON "ticket_messages"("school_id","ticket_id","created_at");

CREATE TABLE "ticket_internal_notes" (
  "id" UUID NOT NULL, "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "author_platform_membership_id" UUID NOT NULL, "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "edited_at" TIMESTAMPTZ(3),
  CONSTRAINT "ticket_internal_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_internal_notes_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ticket_internal_notes_lookup_idx" ON "ticket_internal_notes"("school_id","ticket_id","created_at");

CREATE TABLE "ticket_assignments" (
  "id" UUID NOT NULL, "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "platform_membership_id" UUID NOT NULL, "team_id" UUID, "assigned_by_membership_id" UUID,
  "reason" VARCHAR(500), "active" BOOLEAN NOT NULL DEFAULT true,
  "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "released_at" TIMESTAMPTZ(3),
  CONSTRAINT "ticket_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_assignments_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ticket_status_history" (
  "id" UUID NOT NULL, "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "from_status" "SupportTicketStatus", "to_status" "SupportTicketStatus" NOT NULL,
  "actor_id" UUID, "reason" VARCHAR(500),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_status_history_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ticket_slas" (
  "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL, "policy_snapshot" JSONB NOT NULL,
  "first_response_due" TIMESTAMPTZ(3) NOT NULL, "resolution_due" TIMESTAMPTZ(3) NOT NULL,
  "first_response_at" TIMESTAMPTZ(3), "resolution_at" TIMESTAMPTZ(3),
  "paused_duration_ms" BIGINT NOT NULL DEFAULT 0,
  "first_response_breached" BOOLEAN NOT NULL DEFAULT false,
  "resolution_breached" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ticket_slas_pkey" PRIMARY KEY ("ticket_id"),
  CONSTRAINT "ticket_slas_ticket_key" UNIQUE ("ticket_id","school_id"),
  CONSTRAINT "ticket_slas_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ticket_attachments" (
  "id" UUID NOT NULL, "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "message_id" UUID, "file_asset_id" UUID NOT NULL,
  "visibility" "SupportMessageVisibility" NOT NULL DEFAULT 'PUBLIC',
  "original_name" VARCHAR(255) NOT NULL, "mime_type" VARCHAR(127) NOT NULL,
  "size_bytes" BIGINT NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_attachments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_attachments_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ticket_attachments_message_fkey" FOREIGN KEY ("message_id","ticket_id") REFERENCES "ticket_messages"("id","ticket_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ticket_attachments_file_fkey" FOREIGN KEY ("file_asset_id","school_id") REFERENCES "file_assets"("id","school_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ticket_attachments_size_check" CHECK ("size_bytes" >= 0)
);
CREATE INDEX "ticket_attachments_lookup_idx" ON "ticket_attachments"("school_id","ticket_id","visibility");

CREATE TABLE "ticket_feedback" (
  "id" UUID NOT NULL, "ticket_id" UUID NOT NULL, "school_id" UUID NOT NULL,
  "rating" SMALLINT NOT NULL, "resolved" BOOLEAN NOT NULL, "comment" VARCHAR(1000),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_feedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_feedback_ticket_key" UNIQUE ("ticket_id"),
  CONSTRAINT "ticket_feedback_rating_check" CHECK ("rating" BETWEEN 1 AND 5),
  CONSTRAINT "ticket_feedback_ticket_fkey" FOREIGN KEY ("ticket_id","school_id") REFERENCES "support_tickets"("id","school_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ticket_feedback_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "feature_requests" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "submitted_by" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL, "description" TEXT NOT NULL, "module" VARCHAR(80) NOT NULL,
  "use_case" TEXT NOT NULL, "status" "FeatureRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
  "vote_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "feature_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "feature_requests_vote_check" CHECK ("vote_count" >= 0),
  CONSTRAINT "feature_requests_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "bug_reports" (
  "id" UUID NOT NULL, "school_id" UUID NOT NULL, "submitted_by" UUID NOT NULL,
  "module" VARCHAR(80) NOT NULL, "summary" VARCHAR(200) NOT NULL, "expected" TEXT NOT NULL,
  "actual" TEXT NOT NULL, "reproduction" TEXT NOT NULL, "browser_version" VARCHAR(200),
  "impact_level" VARCHAR(16) NOT NULL, "safe_diagnostic_ref" VARCHAR(128),
  "ticket_id" UUID, "incident_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bug_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bug_reports_school_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "knowledge_base_articles" (
  "id" UUID NOT NULL, "slug" VARCHAR(200) NOT NULL, "title" VARCHAR(200) NOT NULL,
  "summary" VARCHAR(500) NOT NULL, "content" TEXT NOT NULL, "category_key" VARCHAR(80) NOT NULL,
  "audience" VARCHAR(32) NOT NULL, "status" VARCHAR(32) NOT NULL, "author_id" UUID NOT NULL,
  "published_at" TIMESTAMPTZ(3), "archived_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "knowledge_base_articles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "knowledge_base_articles_slug_key" UNIQUE ("slug")
);

CREATE TABLE "platform_announcements" (
  "id" UUID NOT NULL, "title" VARCHAR(200) NOT NULL, "body" TEXT NOT NULL,
  "type" VARCHAR(32) NOT NULL, "priority" VARCHAR(16) NOT NULL,
  "status" "AnnouncementStatus" NOT NULL DEFAULT 'DRAFT',
  "publish_at" TIMESTAMPTZ(3), "expires_at" TIMESTAMPTZ(3), "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "platform_announcements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "platform_announcement_audiences" (
  "id" UUID NOT NULL, "announcement_id" UUID NOT NULL,
  "audience_type" VARCHAR(32) NOT NULL, "audience_ref" VARCHAR(128),
  CONSTRAINT "platform_announcement_audiences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_announcement_audiences_unique" UNIQUE ("announcement_id","audience_type","audience_ref"),
  CONSTRAINT "platform_announcement_audiences_announcement_fkey" FOREIGN KEY ("announcement_id") REFERENCES "platform_announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "platform_incidents" (
  "id" UUID NOT NULL, "title" VARCHAR(200) NOT NULL, "severity" "IncidentSeverity" NOT NULL,
  "status" "IncidentStatus" NOT NULL DEFAULT 'INVESTIGATING',
  "affected_services" TEXT[] NOT NULL, "public_summary" TEXT NOT NULL, "internal_notes" TEXT NOT NULL,
  "detected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" TIMESTAMPTZ(3), "published_at" TIMESTAMPTZ(3), "root_cause" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "platform_incidents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "incident_updates" (
  "id" UUID NOT NULL, "incident_id" UUID NOT NULL, "status" "IncidentStatus" NOT NULL,
  "public_text" TEXT NOT NULL, "internal_text" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "incident_updates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "incident_updates_incident_fkey" FOREIGN KEY ("incident_id") REFERENCES "platform_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "operational_alerts" (
  "id" UUID NOT NULL, "alert_key" VARCHAR(100) NOT NULL, "severity" VARCHAR(16) NOT NULL,
  "status" VARCHAR(16) NOT NULL, "title" VARCHAR(200) NOT NULL, "safe_summary" VARCHAR(500) NOT NULL,
  "acknowledged_by" UUID, "acknowledged_at" TIMESTAMPTZ(3), "resolved_at" TIMESTAMPTZ(3),
  "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "operational_alerts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "operational_alerts_key_key" UNIQUE ("alert_key")
);

ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_internal_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_attachments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_slas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_feedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "feature_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bug_reports" ENABLE ROW LEVEL SECURITY;

GRANT SELECT,INSERT,UPDATE ON
  "support_ticket_categories","support_teams","support_tickets","ticket_messages",
  "ticket_internal_notes","ticket_assignments","ticket_status_history","ticket_slas",
  "ticket_attachments","ticket_feedback","feature_requests","bug_reports"
TO arclivo_app;

DO $$
DECLARE tenant_table TEXT;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'support_tickets','ticket_messages','ticket_internal_notes','ticket_attachments',
    'ticket_assignments','ticket_status_history','ticket_slas','ticket_feedback',
    'feature_requests','bug_reports'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO arclivo_app USING (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK (school_id = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)',
      tenant_table || '_tenant_access', tenant_table
    );
  END LOOP;
END $$;

CREATE POLICY "support_tickets_platform_access" ON "support_tickets" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "support_messages_platform_access" ON "ticket_messages" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

CREATE FUNCTION prevent_support_history_mutation()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  RAISE EXCEPTION 'Support history records are append-only';
END;
$$;
REVOKE ALL ON FUNCTION prevent_support_history_mutation() FROM PUBLIC;
CREATE TRIGGER "ticket_status_history_append_only"
BEFORE UPDATE OR DELETE ON "ticket_status_history"
FOR EACH ROW EXECUTE FUNCTION prevent_support_history_mutation();

CREATE POLICY "ticket_internal_notes_platform_access" ON "ticket_internal_notes" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "ticket_assignments_platform_access" ON "ticket_assignments" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "ticket_status_history_platform_access" ON "ticket_status_history" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "ticket_slas_platform_access" ON "ticket_slas" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

ALTER TABLE "knowledge_base_articles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_announcement_audiences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_incidents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "incident_updates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "operational_alerts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "support_platform_read_write" ON "knowledge_base_articles" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "announcements_platform_read_write" ON "platform_announcements" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "audiences_platform_read_write" ON "platform_announcement_audiences" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "incidents_platform_read_write" ON "platform_incidents" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "incident_updates_platform_read_write" ON "incident_updates" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "alerts_platform_read_write" ON "operational_alerts" FOR ALL TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

GRANT SELECT,INSERT,UPDATE ON
  "knowledge_base_articles","platform_announcements","platform_announcement_audiences",
  "platform_incidents","incident_updates","operational_alerts"
TO arclivo_app;

INSERT INTO "support_ticket_categories" (
  "id","key","name","description","priority","sort_order","is_active","is_planned","created_at","updated_at"
) VALUES
  (gen_random_uuid(),'general','General enquiry','General questions and information','LOW',10,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'account-login','Account and login','Authentication and account access','HIGH',20,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'onboarding','School onboarding','School setup and onboarding','MEDIUM',30,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'billing','Subscription and billing','Subscription, invoices, and billing records','HIGH',40,true,true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'payment','Payment issues','Payment verification and gateway issues','URGENT',50,true,true,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'website','Website design and content','Public website content and display','MEDIUM',60,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'domains','Custom domains','Domain setup, DNS, and routing','HIGH',70,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'ssl','SSL certificates','Certificate issuance and renewal','HIGH',80,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'storage','File and storage issues','Private file upload and storage problems','HIGH',90,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'technical','Technical problems','Technical issues requiring investigation','HIGH',100,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'bug','Bug reports','Confirmed or suspected software defects','HIGH',110,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'feature','Feature requests','Proposed product capability','LOW',120,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'security','Security concerns','Restricted security issue reports','URGENT',130,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
  (gen_random_uuid(),'other','Other','Other support requests','MEDIUM',140,true,false,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "permissions" (
 "id","key","display_name","description","module","action","allowed_scopes","contexts","risk","delegable","status","created_at","updated_at"
) VALUES
 (gen_random_uuid(),'platform.support.view','Platform Support View','Allows viewing authorized support tickets.','platform.support','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.support.assign','Platform Support Assign','Allows assigning support tickets.','platform.support','assign',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.support.reply','Platform Support Reply','Allows replying publicly to authorized support tickets.','platform.support','reply',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.support.internal_note','Platform Support Internal Note','Allows creating private support internal notes.','platform.support','internal_note',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.support.resolve','Platform Support Resolve','Allows resolving authorized support tickets.','platform.support','resolve',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.operations.view','Platform Operations View','Allows viewing verified operations telemetry.','platform.operations','view',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.incidents.manage','Platform Incidents Manage','Allows managing platform incidents.','platform.incidents','manage',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'platform.announcements.publish','Platform Announcements Publish','Allows publishing sanitized platform announcements.','platform.announcements','publish',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.support.create','School Support Create','Allows creating school support tickets.','school.support','create',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.support.view_own','School Support View Own','Allows viewing tickets created by the current user.','school.support','view_own',ARRAY['OWN'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.support.view_school','School Support View School','Allows viewing authorized school-wide support tickets.','school.support','view_school',ARRAY['SCHOOL'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.support.reply','School Support Reply','Allows replying to own authorized school tickets.','school.support','reply',ARRAY['OWN'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.support.reopen','School Support Reopen','Allows reopening eligible resolved tickets.','school.support','reopen',ARRAY['OWN'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'MEDIUM'::"PermissionRisk",false,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 (gen_random_uuid(),'school.support.submit_feedback','School Support Submit Feedback','Allows submitting resolved-ticket feedback.','school.support','submit_feedback',ARRAY['OWN'::"AuthorizationScope"],ARRAY['SCHOOL'::"RoleContext"],'LOW'::"PermissionRisk",true,'IMPLEMENTED'::"PermissionStatus",CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
 "display_name"=EXCLUDED."display_name","description"=EXCLUDED."description","module"=EXCLUDED."module","action"=EXCLUDED."action",
 "allowed_scopes"=EXCLUDED."allowed_scopes","contexts"=EXCLUDED."contexts","risk"=EXCLUDED."risk","delegable"=EXCLUDED."delegable",
 "status"=EXCLUDED."status","updated_at"=CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(),role."id",permission."id",ARRAY['PLATFORM'::"AuthorizationScope"],CURRENT_TIMESTAMP
FROM "roles" role JOIN "permissions" permission ON permission."key" IN (
 'platform.support.view','platform.support.assign','platform.support.reply','platform.support.internal_note','platform.support.resolve',
 'platform.operations.view','platform.incidents.manage','platform.announcements.publish'
) WHERE role."key"='SUPER_ADMIN' AND role."context"='PLATFORM' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;

CREATE POLICY "support_public_status_incidents" ON "platform_incidents" FOR SELECT TO arclivo_app
  USING (
    "published_at" IS NOT NULL
    AND "resolved_at" IS NULL
    AND NULLIF(current_setting('app.public_status_resolution', true), '') = 'enabled'
  );

INSERT INTO "role_permissions" ("id","role_id","permission_id","allowed_scopes","created_at")
SELECT gen_random_uuid(),role."id",permission."id",ARRAY['SCHOOL'::"AuthorizationScope"],CURRENT_TIMESTAMP
FROM "roles" role JOIN "permissions" permission ON permission."key" IN (
 'school.support.create','school.support.view_own','school.support.view_school','school.support.reply','school.support.reopen','school.support.submit_feedback'
) WHERE role."key"='SCHOOL_OWNER' AND role."context"='SCHOOL' AND role."school_id" IS NULL
ON CONFLICT ("role_id","permission_id") DO NOTHING;
