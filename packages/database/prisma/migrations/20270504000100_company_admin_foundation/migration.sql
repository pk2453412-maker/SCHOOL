-- Keep existing owner and sales assignments, references, and audit history.
UPDATE "roles" SET "display_name" = 'Admin'
WHERE "context" = 'PLATFORM' AND "school_id" IS NULL AND "key" = 'SUPER_ADMIN' AND "is_system";
UPDATE "roles" SET "display_name" = 'Sales Partner'
WHERE "context" = 'PLATFORM' AND "school_id" IS NULL AND "key" = 'SALES_EXECUTIVE' AND "is_system";
UPDATE "roles" SET "is_active" = false
WHERE "context" = 'PLATFORM' AND "school_id" IS NULL
  AND "key" IN ('PLATFORM_ADMIN', 'WEBSITE_DESIGNER', 'SUPPORT_EXECUTIVE', 'BILLING_MANAGER')
  AND "is_system";
UPDATE "authorization_versions" SET "version" = "version" + 1 WHERE "scope_key" = 'PLATFORM';

CREATE TABLE "company_admin_profile" (
  "id" text PRIMARY KEY CHECK ("id" = 'company'),
  "profile" jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE "company_admin_preferences" (
  "membership_id" uuid PRIMARY KEY REFERENCES "platform_memberships"("id") ON DELETE CASCADE,
  "preferences" jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE "company_admin_notification_reads" (
  "membership_id" uuid NOT NULL REFERENCES "platform_memberships"("id") ON DELETE CASCADE,
  "event_id" varchar(160) NOT NULL,
  "read_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("membership_id", "event_id")
);

ALTER TABLE "company_admin_profile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "company_admin_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "company_admin_notification_reads" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "company_admin_profile", "company_admin_preferences" TO arclivo_app;
GRANT SELECT, INSERT ON "company_admin_notification_reads" TO arclivo_app;

CREATE POLICY "company_admin_profile_platform" ON "company_admin_profile" TO arclivo_app
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL)
  WITH CHECK (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_admin_preferences_own" ON "company_admin_preferences" TO arclivo_app
  USING ("membership_id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid)
  WITH CHECK ("membership_id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid);
CREATE POLICY "company_admin_notification_reads_own" ON "company_admin_notification_reads" TO arclivo_app
  USING ("membership_id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid)
  WITH CHECK ("membership_id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid);

-- The feed exposes the audit envelope. Audit metadata remains outside the runtime SELECT grant.
GRANT SELECT ("id", "school_id", "actor_id", "action", "entity_type", "entity_id", "created_at")
  ON "audit_logs" TO arclivo_app;
CREATE POLICY "app_company_admin_audit_read" ON "audit_logs" FOR SELECT TO arclivo_app
  USING (
    "school_id" IS NULL AND EXISTS (
      SELECT 1 FROM "platform_role_assignments" a
      JOIN "roles" r ON r."id" = a."role_id"
      JOIN "platform_memberships" m ON m."id" = a."membership_id"
      WHERE m."id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
        AND m."user_id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
        AND m."status" = 'ACTIVE' AND a."status" = 'ACTIVE'
        AND a."starts_at" <= CURRENT_TIMESTAMP AND (a."expires_at" IS NULL OR a."expires_at" > CURRENT_TIMESTAMP)
        AND r."context" = 'PLATFORM' AND r."school_id" IS NULL AND r."key" = 'SUPER_ADMIN'
        AND r."is_system" AND r."is_active" AND r."archived_at" IS NULL
    )
  );
CREATE INDEX "audit_logs_company_feed_idx" ON "audit_logs" ("created_at" DESC, "id" DESC) WHERE "school_id" IS NULL;
CREATE INDEX "billing_payments_collection_period_idx" ON "billing_payments" ("captured_at", "currency") WHERE "captured_at" IS NOT NULL;
CREATE INDEX "billing_refunds_completion_period_idx" ON "billing_refunds" ("completed_at", "currency") WHERE "completed_at" IS NOT NULL;


CREATE OR REPLACE FUNCTION public.platform_school_directory(
  p_search TEXT,
  p_status TEXT,
  p_page INTEGER,
  p_page_size INTEGER,
  p_sort TEXT
)
RETURNS TABLE (
  total_count BIGINT,
  school_id UUID,
  school_code TEXT,
  slug TEXT,
  school_name TEXT,
  school_status TEXT,
  city TEXT,
  state_province TEXT,
  branch_count BIGINT,
  primary_branch_name TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NULL THEN
    RAISE EXCEPTION 'A verified platform transaction is required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH filtered_schools AS (
    SELECT school.*
    FROM public."schools" AS school
    LEFT JOIN public."school_profiles" AS profile ON profile."school_id" = school."id"
    WHERE (p_search IS NULL OR (
      POSITION(LOWER(p_search) IN LOWER(school."name")) > 0
      OR POSITION(LOWER(p_search) IN LOWER(school."school_code")) > 0
      OR POSITION(LOWER(p_search) IN LOWER(school."slug")) > 0
      OR POSITION(LOWER(p_search) IN LOWER(COALESCE(profile."city", ''))) > 0
      OR POSITION(LOWER(p_search) IN LOWER(COALESCE(profile."state_province", ''))) > 0
    ))
      AND (p_status IS NULL OR school."status"::TEXT = p_status)
  ),
  page_rows AS (
    SELECT
      filtered."id",
      filtered."school_code",
      filtered."slug",
      filtered."name",
      filtered."status"::TEXT AS status,
      profile."city",
      profile."state_province",
      (
        SELECT COUNT(*)::BIGINT FROM public."branches" AS branch
        WHERE branch."school_id" = filtered."id"
      ) AS branch_count,
      (
        SELECT branch."name" FROM public."branches" AS branch
        WHERE branch."school_id" = filtered."id" AND branch."is_primary" AND branch."is_active"
        ORDER BY branch."created_at", branch."id"
        LIMIT 1
      ) AS primary_branch_name,
      filtered."created_at"
    FROM filtered_schools AS filtered
    LEFT JOIN public."school_profiles" AS profile ON profile."school_id" = filtered."id"
    ORDER BY CASE WHEN p_sort = 'name' THEN lower(filtered."name") END, filtered."created_at" DESC, filtered."id"
    OFFSET LEAST(GREATEST(p_page, 0), 10000) * LEAST(GREATEST(p_page_size, 1), 50)
    LIMIT LEAST(GREATEST(p_page_size, 1), 50)
  )
  SELECT
    (SELECT COUNT(*)::BIGINT FROM filtered_schools),
    page_rows."id",
    page_rows."school_code"::TEXT,
    page_rows."slug"::TEXT,
    page_rows."name"::TEXT,
    page_rows.status,
    page_rows."city"::TEXT,
    page_rows."state_province"::TEXT,
    page_rows.branch_count,
    page_rows.primary_branch_name::TEXT,
    page_rows."created_at"
  FROM page_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_school_directory(TEXT, TEXT, INTEGER, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_school_directory(TEXT, TEXT, INTEGER, INTEGER, TEXT) TO arclivo_app;


-- Install the company-specific permissions during migration for existing deployments.
WITH catalog (module, action, label, risk) AS (VALUES
  ('platform.dashboard', 'view', 'View business dashboard', 'LOW'),
  ('platform.search', 'use', 'Search company records', 'LOW'),
  ('platform.notifications', 'view', 'View company notifications', 'LOW'),
  ('platform.activity', 'view', 'View company activity', 'HIGH'),
  ('platform.activity', 'export', 'Export company activity', 'HIGH'),
  ('platform.configuration', 'manage', 'Manage company configuration', 'HIGH'),
  ('platform.billing', 'view', 'View platform billing', 'HIGH'),
  ('platform.billing.payments', 'approve', 'Approve manual platform payments', 'HIGH'),
  ('platform.knowledge_base', 'update', 'Maintain the knowledge base', 'LOW'),
  ('platform.automation', 'view', 'View platform automation', 'LOW'),
  ('platform.system', 'health', 'View system health', 'LOW'),
  ('platform.roles', 'assign_admin', 'Assign the protected company Admin role', 'CRITICAL'),
  ('platform.schools', 'suspend', 'Change school operating status', 'HIGH'),
  ('platform.branches', 'manage', 'Manage school branches', 'HIGH'),
  ('platform.support', 'create', 'Create company support tickets', 'LOW'),
  ('platform.knowledge_base', 'publish', 'Publish knowledge articles', 'LOW'),
  ('platform.announcements', 'publish', 'Publish company announcements', 'LOW'),
  ('platform.support', 'internal_note', 'Add internal support notes', 'LOW'),
  ('platform.support', 'escalate', 'Escalate support tickets', 'LOW'),
  ('platform.support', 'view_analytics', 'View support analytics', 'LOW'),
  ('platform.knowledge_base', 'create', 'Create knowledge articles', 'LOW'),
  ('platform.incidents', 'publish', 'Publish platform incidents', 'LOW'),
  ('platform.operations', 'manage_alerts', 'Manage platform alerts', 'LOW'),
  ('platform.schools', 'owners.view', 'View school owner directory', 'HIGH')
), saved AS (
  INSERT INTO permissions (id, key, display_name, description, module, action, allowed_scopes, contexts, risk, delegable, status, updated_at)
  SELECT gen_random_uuid(), module || '.' || action, label, label, module, action,
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"],
    risk::"PermissionRisk", risk IN ('LOW', 'MEDIUM'), 'IMPLEMENTED', CURRENT_TIMESTAMP FROM catalog WHERE true
  ON CONFLICT (key) DO UPDATE SET status = 'IMPLEMENTED', updated_at = CURRENT_TIMESTAMP
  RETURNING id
)
INSERT INTO role_permissions (id, role_id, permission_id, allowed_scopes)
SELECT gen_random_uuid(), r.id, p.id, ARRAY['PLATFORM'::"AuthorizationScope"]
FROM roles r CROSS JOIN saved p
WHERE r.context = 'PLATFORM' AND r.school_id IS NULL AND r.key = 'SUPER_ADMIN' AND r.is_system
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Company account profile edits touch the display name only.
GRANT UPDATE ("display_name") ON "users" TO arclivo_app;
CREATE POLICY "company_admin_own_display_name" ON "users" FOR UPDATE TO arclivo_app
  USING (
    "id" = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM "platform_memberships" m JOIN "platform_role_assignments" a ON a."membership_id" = m."id"
      JOIN "roles" r ON r."id" = a."role_id"
      WHERE m."id" = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
        AND m."user_id" = "users"."id" AND m."status" = 'ACTIVE'
        AND r."context" = 'PLATFORM' AND r."key" = 'SUPER_ADMIN' AND r."is_system" AND r."is_active" AND r."archived_at" IS NULL
        AND a."status" = 'ACTIVE' AND a."starts_at" <= CURRENT_TIMESTAMP
        AND (a."expires_at" IS NULL OR a."expires_at" > CURRENT_TIMESTAMP)
    )
  );

CREATE FUNCTION public.company_school_owners(p_search text, p_limit integer, p_offset integer, p_school_ids uuid[])
RETURNS TABLE (membership_id uuid, school_id uuid, school text, code text, owner text, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT m.id, s.id, s.name::text, s.school_code::text, u.display_name::text, count(*) OVER ()
  FROM public.school_memberships m
  JOIN public.schools s ON s.id = m.school_id
  JOIN public.users u ON u.id = m.user_id
  WHERE m.membership_type = 'SCHOOL_OWNER' AND m.status = 'ACTIVE' AND u.status = 'ACTIVE'
    AND (p_school_ids IS NULL OR s.id = ANY(p_school_ids))
    AND (p_search IS NULL OR position(lower(p_search) IN lower(concat_ws(' ', s.name, s.school_code, u.display_name, u.email))) > 0)
    AND EXISTS (
      SELECT 1 FROM public.platform_role_assignments a
      JOIN public.roles r ON r.id = a.role_id
      JOIN public.platform_memberships p ON p.id = a.membership_id
      WHERE p.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
        AND p.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND p.status = 'ACTIVE'
        AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP
        AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'PLATFORM' AND r.school_id IS NULL AND r.key = 'SUPER_ADMIN'
        AND r.is_system AND r.is_active AND r.archived_at IS NULL
    )
  ORDER BY s.name, u.display_name, m.id
  LIMIT LEAST(GREATEST(p_limit, 1), 100) OFFSET GREATEST(p_offset, 0);
$$;
REVOKE ALL ON FUNCTION public.company_school_owners(TEXT, INTEGER, INTEGER, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_owners(TEXT, INTEGER, INTEGER, UUID[]) TO arclivo_app;


-- Aggregate tenant usage for the Admin dashboard without exposing people records.
CREATE FUNCTION public.company_school_population(p_school_ids uuid[])
RETURNS TABLE (school_id uuid, students int, employees int, logo uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH authorized AS (
    SELECT 1 FROM public.platform_role_assignments a
    JOIN public.roles r ON r.id = a.role_id
    JOIN public.platform_memberships p ON p.id = a.membership_id
    WHERE p.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
      AND p.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND p.status = 'ACTIVE'
      AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      AND r.context = 'PLATFORM' AND r.school_id IS NULL AND r.key = 'SUPER_ADMIN'
      AND r.is_system AND r.is_active AND r.archived_at IS NULL
    LIMIT 1
  )
  SELECT NULL::uuid, (SELECT count(*)::int FROM public.students WHERE archived_at IS NULL),
    (SELECT count(*)::int FROM public.employees WHERE archived_at IS NULL), NULL::uuid
  FROM authorized WHERE p_school_ids IS NULL
  UNION ALL
  SELECT s.id,
    (SELECT count(*)::int FROM public.students t WHERE t.school_id = s.id AND t.archived_at IS NULL),
    (SELECT count(*)::int FROM public.employees e WHERE e.school_id = s.id AND e.archived_at IS NULL),
    f.id
  FROM authorized CROSS JOIN public.schools s
  LEFT JOIN public.school_profiles p ON p.school_id = s.id
  LEFT JOIN public.file_assets f ON f.id = p.logo_asset_id AND f.school_id = s.id
    AND f.visibility = 'PUBLIC' AND f.lifecycle_status = 'ACTIVE' AND f.category = 'BRANDING'
    AND f.mime_type LIKE 'image/%' AND s.status IN ('ACTIVE', 'TRIAL')
  WHERE s.id = ANY(p_school_ids) AND cardinality(p_school_ids) <= 50;
$$;
REVOKE ALL ON FUNCTION public.company_school_population(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_population(UUID[]) TO arclivo_app;


-- Only the existing schema owner can resolve the underlying tenant rows.
GRANT SELECT ON users, school_memberships, platform_memberships TO arclivo_migrator;
CREATE POLICY "company_directory_users_migrator" ON users FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_directory_school_memberships_migrator" ON school_memberships FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_directory_platform_memberships_migrator" ON platform_memberships FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_population_employees_migrator" ON employees FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_automation_events_migrator" ON auto_dead_letters FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_automation_executions_migrator" ON auto_executions FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_automation_workflows_migrator" ON auto_workflows FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE POLICY "company_automation_schedules_migrator" ON auto_schedules FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);

ALTER FUNCTION public.platform_school_directory(TEXT, TEXT, INTEGER, INTEGER, TEXT) OWNER TO arclivo_migrator;
ALTER FUNCTION public.company_school_owners(TEXT, INTEGER, INTEGER, UUID[]) OWNER TO arclivo_migrator;
ALTER FUNCTION public.company_school_population(UUID[]) OWNER TO arclivo_migrator;

CREATE FUNCTION public.company_admin_database_context()
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_role_assignments a
    JOIN public.roles r ON r.id = a.role_id JOIN public.platform_memberships m ON m.id = a.membership_id
    WHERE m.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
      AND m.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND m.status = 'ACTIVE'
      AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      AND r.context = 'PLATFORM' AND r.school_id IS NULL AND r.key = 'SUPER_ADMIN' AND r.is_system AND r.is_active AND r.archived_at IS NULL
  );
$$;
REVOKE ALL ON FUNCTION public.company_admin_database_context() FROM PUBLIC;
ALTER FUNCTION public.company_admin_database_context() OWNER TO arclivo_migrator;

CREATE FUNCTION public.company_automation_failures(p_since timestamptz, p_only_open boolean, p_limit int)
RETURNS TABLE (id uuid, status text, school text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT d.id, d.status::text, s.name::text, d.created_at
  FROM public.auto_dead_letters d JOIN public.schools s ON s.id = d.school_id
  WHERE public.company_admin_database_context()
    AND d.created_at >= greatest(p_since, CURRENT_TIMESTAMP - interval '90 days')
    AND (NOT p_only_open OR d.status = 'OPEN')
  ORDER BY d.created_at DESC, d.id
  LIMIT least(greatest(p_limit, 1), 10000);
$$;
REVOKE ALL ON FUNCTION public.company_automation_failures(TIMESTAMPTZ, BOOLEAN, INTEGER) FROM PUBLIC;
ALTER FUNCTION public.company_automation_failures(TIMESTAMPTZ, BOOLEAN, INTEGER) OWNER TO arclivo_migrator;
GRANT EXECUTE ON FUNCTION public.company_automation_failures(TIMESTAMPTZ, BOOLEAN, INTEGER) TO arclivo_app;

CREATE FUNCTION public.company_automation_metrics()
RETURNS TABLE (workflows int, schedules int, dead_letters int, executions jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT (SELECT count(*)::int FROM public.auto_workflows WHERE status = 'ACTIVE' AND archived_at IS NULL),
    (SELECT count(*)::int FROM public.auto_schedules WHERE is_active),
    (SELECT count(*)::int FROM public.auto_dead_letters WHERE status = 'OPEN'),
    coalesce((SELECT jsonb_agg(jsonb_build_object('status', status, '_count', jsonb_build_object('_all', total)) ORDER BY status)
      FROM (SELECT status::text, count(*)::int AS total FROM public.auto_executions WHERE NOT is_dry_run GROUP BY status) counts), '[]'::jsonb)
  WHERE public.company_admin_database_context();
$$;
REVOKE ALL ON FUNCTION public.company_automation_metrics() FROM PUBLIC;
ALTER FUNCTION public.company_automation_metrics() OWNER TO arclivo_migrator;
GRANT EXECUTE ON FUNCTION public.company_automation_metrics() TO arclivo_app;

GRANT SELECT (id, user_id, active_platform_membership_id, authentication_level, created_at, last_activity_at, expires_at, absolute_expires_at, revoked_at)
  ON auth_sessions TO arclivo_migrator;
CREATE POLICY "company_login_history_migrator" ON auth_sessions FOR SELECT TO arclivo_migrator
  USING (active_platform_membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
    AND user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);

CREATE FUNCTION public.company_login_history(p_offset int, p_limit int)
RETURNS TABLE (id uuid, started_at timestamptz, authentication_level text, state text, last_activity timestamptz, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT s.id, s.created_at, s.authentication_level::text,
    CASE WHEN s.revoked_at IS NOT NULL THEN 'Revoked'
      WHEN least(s.expires_at, s.absolute_expires_at) <= CURRENT_TIMESTAMP THEN 'Expired'
      ELSE 'Active' END,
    s.last_activity_at, count(*) OVER ()
  FROM public.auth_sessions s
  WHERE public.company_admin_database_context()
    AND s.active_platform_membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
    AND s.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
  ORDER BY s.created_at DESC, s.id DESC
  OFFSET greatest(p_offset, 0) LIMIT least(greatest(p_limit, 1), 100);
$$;
REVOKE ALL ON FUNCTION public.company_login_history(INTEGER, INTEGER) FROM PUBLIC;
ALTER FUNCTION public.company_login_history(INTEGER, INTEGER) OWNER TO arclivo_migrator;
GRANT EXECUTE ON FUNCTION public.company_login_history(INTEGER, INTEGER) TO arclivo_app;

CREATE INDEX "company_activity_sessions_idx" ON "auth_sessions" ("active_platform_membership_id", "created_at" DESC)
  WHERE "active_platform_membership_id" IS NOT NULL;
CREATE INDEX "company_registrations_period_idx" ON "schools" ("created_at");
CREATE INDEX "company_support_ticket_period_idx" ON "support_tickets" ("created_at");
CREATE INDEX "company_billing_refund_request_period_idx" ON "billing_refunds" ("created_at");

CREATE POLICY "company_website_analytics_migrator" ON website_analytics_daily FOR SELECT TO arclivo_migrator
  USING (NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NOT NULL);
CREATE INDEX "company_website_analytics_period_idx" ON website_analytics_daily (metric_date);
CREATE INDEX "company_app_distribution_period_idx" ON application_download_events (event_type, occurred_at);
CREATE FUNCTION public.company_website_page_views(p_start date, p_end date)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT sum(page_views) FROM public.website_analytics_daily
  WHERE public.company_admin_database_context() AND metric_date >= p_start AND metric_date < p_end
    AND p_end - p_start BETWEEN 1 AND 366;
$$;
REVOKE ALL ON FUNCTION public.company_website_page_views(DATE, DATE) FROM PUBLIC;
ALTER FUNCTION public.company_website_page_views(DATE, DATE) OWNER TO arclivo_migrator;
GRANT EXECUTE ON FUNCTION public.company_website_page_views(DATE, DATE) TO arclivo_app;


-- Profile data and notice state stay inside the authorized Admin context.
GRANT EXECUTE ON FUNCTION public.company_admin_database_context() TO arclivo_app;
ALTER POLICY "company_admin_profile_platform" ON company_admin_profile
  USING (public.company_admin_database_context())
  WITH CHECK (public.company_admin_database_context());
