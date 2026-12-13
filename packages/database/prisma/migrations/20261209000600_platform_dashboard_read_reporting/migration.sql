UPDATE "permissions"
SET "status" = 'IMPLEMENTED', "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'platform.schools.view',
  'platform.branches.view',
  'platform.domains.view',
  'platform.website_projects.view'
);

INSERT INTO "role_permissions" (
  "id", "role_id", "permission_id", "allowed_scopes", "created_at"
)
SELECT
  gen_random_uuid(),
  role_row."id",
  permission_row."id",
  ARRAY['PLATFORM']::"AuthorizationScope"[],
  CURRENT_TIMESTAMP
FROM "roles" AS role_row
JOIN "permissions" AS permission_row
  ON permission_row."key" IN (
    'platform.branches.view',
    'platform.domains.view',
    'platform.website_projects.view'
  )
WHERE role_row."key" = 'SUPER_ADMIN'
  AND role_row."context" = 'PLATFORM'
  AND role_row."school_id" IS NULL
  AND role_row."is_system"
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "roles"
SET "template_version" = 2, "updated_at" = CURRENT_TIMESTAMP
WHERE "key" = 'SUPER_ADMIN' AND "context" = 'PLATFORM' AND "school_id" IS NULL;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "context" = 'PLATFORM' AND "scope_key" = 'PLATFORM';

CREATE FUNCTION public.platform_dashboard_school_metrics(p_period_days INTEGER)
RETURNS TABLE (
  total_schools BIGINT,
  active_schools BIGINT,
  trial_schools BIGINT,
  draft_schools BIGINT,
  pending_schools BIGINT,
  suspended_schools BIGINT,
  created_current_period BIGINT,
  created_previous_period BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NULL THEN
    RAISE EXCEPTION 'A verified platform transaction is required' USING ERRCODE = '42501';
  END IF;
  IF p_period_days NOT IN (7, 30, 90) THEN
    RAISE EXCEPTION 'Unsupported platform reporting period' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE school."status" = 'ACTIVE')::BIGINT,
    COUNT(*) FILTER (WHERE school."status" = 'TRIAL')::BIGINT,
    COUNT(*) FILTER (WHERE school."status" = 'DRAFT')::BIGINT,
    COUNT(*) FILTER (WHERE school."status" = 'PENDING')::BIGINT,
    COUNT(*) FILTER (WHERE school."status" = 'SUSPENDED')::BIGINT,
    COUNT(*) FILTER (
      WHERE school."created_at" >= CURRENT_TIMESTAMP - make_interval(days => p_period_days)
    )::BIGINT,
    COUNT(*) FILTER (
      WHERE school."created_at" >= CURRENT_TIMESTAMP - make_interval(days => p_period_days * 2)
        AND school."created_at" < CURRENT_TIMESTAMP - make_interval(days => p_period_days)
    )::BIGINT
  FROM public."schools" AS school;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_dashboard_school_metrics(INTEGER) FROM PUBLIC;

CREATE FUNCTION public.platform_dashboard_school_growth(p_months INTEGER)
RETURNS TABLE (month_start DATE, registrations BIGINT, cumulative_schools BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NULL THEN
    RAISE EXCEPTION 'A verified platform transaction is required' USING ERRCODE = '42501';
  END IF;
  IF p_months NOT IN (6, 12, 24) THEN
    RAISE EXCEPTION 'Unsupported school growth window' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH month_series AS (
    SELECT generated_month::DATE AS month_start
    FROM generate_series(
      date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::DATE - make_interval(months => p_months - 1),
      date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::DATE,
      INTERVAL '1 month'
    ) AS generated_month
  )
  SELECT
    month_series.month_start,
    (
      SELECT COUNT(*)::BIGINT FROM public."schools" AS school
      WHERE school."created_at" AT TIME ZONE 'UTC' >= month_series.month_start
        AND school."created_at" AT TIME ZONE 'UTC' < month_series.month_start + INTERVAL '1 month'
    ),
    (
      SELECT COUNT(*)::BIGINT FROM public."schools" AS school
      WHERE school."created_at" AT TIME ZONE 'UTC' < month_series.month_start + INTERVAL '1 month'
    )
  FROM month_series
  ORDER BY month_series.month_start;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_dashboard_school_growth(INTEGER) FROM PUBLIC;

CREATE FUNCTION public.platform_dashboard_branch_metrics()
RETURNS TABLE (total_branches BIGINT, active_branches BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NULLIF(current_setting('app.current_platform_membership_id', true), '') IS NULL THEN
    RAISE EXCEPTION 'A verified platform transaction is required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT COUNT(*)::BIGINT, COUNT(*) FILTER (WHERE branch."is_active")::BIGINT
  FROM public."branches" AS branch;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_dashboard_branch_metrics() FROM PUBLIC;

CREATE FUNCTION public.platform_dashboard_website_metrics()
RETURNS TABLE (
  configured_websites BIGINT,
  websites_with_published_pages BIGINT,
  websites_with_draft_pages BIGINT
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
  SELECT
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (
      WHERE EXISTS (
        SELECT 1 FROM public."website_pages" AS page
        WHERE page."website_id" = website."id"
          AND page."school_id" = website."school_id"
          AND page."status" = 'PUBLISHED'
      )
    )::BIGINT,
    COUNT(*) FILTER (
      WHERE EXISTS (
        SELECT 1 FROM public."website_pages" AS page
        WHERE page."website_id" = website."id"
          AND page."school_id" = website."school_id"
          AND page."status" = 'DRAFT'
      )
    )::BIGINT
  FROM public."websites" AS website;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_dashboard_website_metrics() FROM PUBLIC;

CREATE FUNCTION public.platform_dashboard_domain_metrics()
RETURNS TABLE (
  registered_domains BIGINT,
  verified_domains BIGINT,
  primary_domains BIGINT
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
  SELECT
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE domain."verification_status" = 'VERIFIED')::BIGINT,
    COUNT(*) FILTER (WHERE domain."is_primary" AND domain."is_active")::BIGINT
  FROM public."domains" AS domain;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_dashboard_domain_metrics() FROM PUBLIC;

CREATE FUNCTION public.platform_dashboard_storage_metrics()
RETURNS TABLE (
  tracked_files BIGINT,
  tracked_bytes TEXT,
  public_files BIGINT,
  public_bytes TEXT,
  private_files BIGINT,
  private_bytes TEXT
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
  SELECT
    COUNT(*)::BIGINT,
    COALESCE(SUM(asset."size_bytes"), 0)::TEXT,
    COUNT(*) FILTER (WHERE asset."visibility" = 'PUBLIC')::BIGINT,
    COALESCE(SUM(asset."size_bytes") FILTER (WHERE asset."visibility" = 'PUBLIC'), 0)::TEXT,
    COUNT(*) FILTER (WHERE asset."visibility" = 'PRIVATE')::BIGINT,
    COALESCE(SUM(asset."size_bytes") FILTER (WHERE asset."visibility" = 'PRIVATE'), 0)::TEXT
  FROM public."file_assets" AS asset
  WHERE asset."lifecycle_status" = 'ACTIVE';
END;
$$;
REVOKE ALL ON FUNCTION public.platform_dashboard_storage_metrics() FROM PUBLIC;

CREATE FUNCTION public.platform_school_directory(
  p_search TEXT,
  p_status TEXT,
  p_page INTEGER,
  p_page_size INTEGER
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
    ORDER BY filtered."created_at" DESC, filtered."id"
    OFFSET LEAST(GREATEST(p_page, 0), 10000) * LEAST(GREATEST(p_page_size, 1), 50)
    LIMIT LEAST(GREATEST(p_page_size, 1), 50)
  )
  SELECT
    (SELECT COUNT(*)::BIGINT FROM filtered_schools),
    page_rows."id",
    page_rows."school_code",
    page_rows."slug",
    page_rows."name",
    page_rows.status,
    page_rows."city",
    page_rows."state_province",
    page_rows.branch_count,
    page_rows.primary_branch_name,
    page_rows."created_at"
  FROM page_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_school_directory(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC;

CREATE FUNCTION public.platform_branch_directory(
  p_search TEXT,
  p_school_id UUID,
  p_active BOOLEAN,
  p_page INTEGER,
  p_page_size INTEGER
)
RETURNS TABLE (
  total_count BIGINT,
  branch_id UUID,
  branch_code TEXT,
  branch_name TEXT,
  school_id UUID,
  school_name TEXT,
  city TEXT,
  state_province TEXT,
  is_primary BOOLEAN,
  is_active BOOLEAN,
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
  WITH filtered_branches AS (
    SELECT branch.*, school."name" AS parent_school_name
    FROM public."branches" AS branch
    JOIN public."schools" AS school ON school."id" = branch."school_id"
    WHERE (p_school_id IS NULL OR branch."school_id" = p_school_id)
      AND (p_active IS NULL OR branch."is_active" = p_active)
      AND (p_search IS NULL OR (
        POSITION(LOWER(p_search) IN LOWER(branch."name")) > 0
        OR POSITION(LOWER(p_search) IN LOWER(branch."code")) > 0
        OR POSITION(LOWER(p_search) IN LOWER(school."name")) > 0
      ))
  ),
  page_rows AS (
    SELECT
      filtered."id",
      filtered."code",
      filtered."name",
      filtered."school_id",
      filtered.parent_school_name,
      filtered."city",
      filtered."state_province",
      filtered."is_primary",
      filtered."is_active",
      filtered."created_at"
    FROM filtered_branches AS filtered
    ORDER BY filtered.parent_school_name, filtered."name", filtered."id"
    OFFSET LEAST(GREATEST(p_page, 0), 10000) * LEAST(GREATEST(p_page_size, 1), 50)
    LIMIT LEAST(GREATEST(p_page_size, 1), 50)
  )
  SELECT
    (SELECT COUNT(*)::BIGINT FROM filtered_branches),
    page_rows."id",
    page_rows."code",
    page_rows."name",
    page_rows."school_id",
    page_rows.parent_school_name,
    page_rows."city",
    page_rows."state_province",
    page_rows."is_primary",
    page_rows."is_active",
    page_rows."created_at"
  FROM page_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_branch_directory(TEXT, UUID, BOOLEAN, INTEGER, INTEGER) FROM PUBLIC;

CREATE FUNCTION public.platform_website_directory(
  p_search TEXT,
  p_page INTEGER,
  p_page_size INTEGER
)
RETURNS TABLE (
  total_count BIGINT,
  school_id UUID,
  school_name TEXT,
  page_count BIGINT,
  published_page_count BIGINT,
  draft_page_count BIGINT,
  has_theme BOOLEAN,
  updated_at TIMESTAMPTZ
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
  WITH filtered_websites AS (
    SELECT website.*, school."name" AS parent_school_name
    FROM public."websites" AS website
    JOIN public."schools" AS school ON school."id" = website."school_id"
    WHERE p_search IS NULL OR (
      POSITION(LOWER(p_search) IN LOWER(school."name")) > 0
      OR POSITION(LOWER(p_search) IN LOWER(school."school_code")) > 0
    )
  ),
  page_rows AS (
    SELECT
      filtered."school_id",
      filtered.parent_school_name,
      (
        SELECT COUNT(*)::BIGINT FROM public."website_pages" AS page
        WHERE page."website_id" = filtered."id" AND page."school_id" = filtered."school_id"
      ) AS page_count,
      (
        SELECT COUNT(*)::BIGINT FROM public."website_pages" AS page
        WHERE page."website_id" = filtered."id"
          AND page."school_id" = filtered."school_id"
          AND page."status" = 'PUBLISHED'
      ) AS published_page_count,
      (
        SELECT COUNT(*)::BIGINT FROM public."website_pages" AS page
        WHERE page."website_id" = filtered."id"
          AND page."school_id" = filtered."school_id"
          AND page."status" = 'DRAFT'
      ) AS draft_page_count,
      EXISTS (
        SELECT 1 FROM public."website_themes" AS theme
        WHERE theme."school_id" = filtered."school_id"
      ) AS has_theme,
      filtered."updated_at"
    FROM filtered_websites AS filtered
    ORDER BY filtered.parent_school_name, filtered."school_id"
    OFFSET LEAST(GREATEST(p_page, 0), 10000) * LEAST(GREATEST(p_page_size, 1), 50)
    LIMIT LEAST(GREATEST(p_page_size, 1), 50)
  )
  SELECT
    (SELECT COUNT(*)::BIGINT FROM filtered_websites),
    page_rows."school_id",
    page_rows.parent_school_name,
    page_rows.page_count,
    page_rows.published_page_count,
    page_rows.draft_page_count,
    page_rows.has_theme,
    page_rows."updated_at"
  FROM page_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_website_directory(TEXT, INTEGER, INTEGER) FROM PUBLIC;

CREATE FUNCTION public.platform_domain_directory(
  p_search TEXT,
  p_verification_status TEXT,
  p_type TEXT,
  p_page INTEGER,
  p_page_size INTEGER
)
RETURNS TABLE (
  total_count BIGINT,
  domain_id UUID,
  hostname TEXT,
  school_id UUID,
  school_name TEXT,
  domain_type TEXT,
  verification_status TEXT,
  certificate_status TEXT,
  is_primary BOOLEAN,
  is_active BOOLEAN,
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
  WITH filtered_domains AS (
    SELECT domain.*, school."name" AS parent_school_name
    FROM public."domains" AS domain
    JOIN public."schools" AS school ON school."id" = domain."school_id"
    WHERE (p_search IS NULL OR (
      POSITION(LOWER(p_search) IN LOWER(domain."hostname")) > 0
      OR POSITION(LOWER(p_search) IN LOWER(school."name")) > 0
    ))
      AND (p_verification_status IS NULL OR domain."verification_status"::TEXT = p_verification_status)
      AND (p_type IS NULL OR domain."type"::TEXT = p_type)
  ),
  page_rows AS (
    SELECT filtered.*
    FROM filtered_domains AS filtered
    ORDER BY filtered."created_at" DESC, filtered."id"
    OFFSET LEAST(GREATEST(p_page, 0), 10000) * LEAST(GREATEST(p_page_size, 1), 50)
    LIMIT LEAST(GREATEST(p_page_size, 1), 50)
  )
  SELECT
    (SELECT COUNT(*)::BIGINT FROM filtered_domains),
    page_rows."id",
    page_rows."hostname",
    page_rows."school_id",
    page_rows.parent_school_name,
    page_rows."type"::TEXT,
    page_rows."verification_status"::TEXT,
    page_rows."certificate_status"::TEXT,
    page_rows."is_primary",
    page_rows."is_active",
    page_rows."created_at"
  FROM page_rows;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_domain_directory(TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC;

CREATE FUNCTION public.platform_school_detail(p_school_id UUID)
RETURNS TABLE (
  school_id UUID,
  school_code TEXT,
  slug TEXT,
  school_name TEXT,
  school_status TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  legal_name TEXT,
  school_type TEXT,
  education_board TEXT,
  affiliation_number TEXT,
  registration_number TEXT,
  establishment_year SMALLINT,
  email TEXT,
  phone TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state_province TEXT,
  postal_code TEXT,
  country_code TEXT,
  branch_count BIGINT,
  active_branch_count BIGINT,
  primary_branch_id UUID,
  primary_branch_name TEXT,
  primary_branch_city TEXT,
  primary_branch_state_province TEXT,
  academic_session_id UUID,
  academic_session_name TEXT,
  academic_session_code TEXT,
  academic_session_start DATE,
  academic_session_end DATE,
  academic_session_status TEXT,
  academic_session_locked BOOLEAN,
  website_configured BOOLEAN,
  website_updated_at TIMESTAMPTZ,
  website_page_count BIGINT,
  website_published_page_count BIGINT,
  website_draft_page_count BIGINT,
  website_has_theme BOOLEAN,
  primary_domain_hostname TEXT,
  primary_domain_type TEXT,
  primary_domain_verification_status TEXT,
  primary_domain_certificate_status TEXT,
  enabled_feature_keys TEXT[]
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
  SELECT
    school."id",
    school."school_code"::TEXT,
    school."slug"::TEXT,
    school."name"::TEXT,
    school."status"::TEXT,
    school."created_at",
    school."updated_at",
    profile."legal_name"::TEXT,
    profile."school_type"::TEXT,
    profile."education_board"::TEXT,
    profile."affiliation_number"::TEXT,
    profile."registration_number"::TEXT,
    profile."establishment_year",
    profile."email"::TEXT,
    profile."phone"::TEXT,
    profile."address_line_1"::TEXT,
    profile."address_line_2"::TEXT,
    profile."city"::TEXT,
    profile."state_province"::TEXT,
    profile."postal_code"::TEXT,
    profile."country_code"::TEXT,
    (SELECT COUNT(*)::BIGINT FROM public."branches" AS branch WHERE branch."school_id" = school."id"),
    (SELECT COUNT(*)::BIGINT FROM public."branches" AS branch WHERE branch."school_id" = school."id" AND branch."is_active"),
    primary_branch."id",
    primary_branch."name"::TEXT,
    primary_branch."city"::TEXT,
    primary_branch."state_province"::TEXT,
    academic_session."id",
    academic_session."name"::TEXT,
    academic_session."code"::TEXT,
    academic_session."start_date",
    academic_session."end_date",
    academic_session."status"::TEXT,
    academic_session."is_locked",
    website."id" IS NOT NULL,
    website."updated_at",
    (SELECT COUNT(*)::BIGINT FROM public."website_pages" AS page
      WHERE page."school_id" = school."id" AND page."website_id" = website."id"),
    (SELECT COUNT(*)::BIGINT FROM public."website_pages" AS page
      WHERE page."school_id" = school."id" AND page."website_id" = website."id" AND page."status" = 'PUBLISHED'),
    (SELECT COUNT(*)::BIGINT FROM public."website_pages" AS page
      WHERE page."school_id" = school."id" AND page."website_id" = website."id" AND page."status" = 'DRAFT'),
    EXISTS (SELECT 1 FROM public."website_themes" AS theme WHERE theme."school_id" = school."id"),
    primary_domain."hostname",
    primary_domain."type"::TEXT,
    primary_domain."verification_status"::TEXT,
    primary_domain."certificate_status"::TEXT,
    COALESCE((
      SELECT array_agg(feature."key"::TEXT ORDER BY feature."key")
      FROM public."feature_definitions" AS feature
      LEFT JOIN public."school_feature_overrides" AS feature_override
        ON feature_override."school_id" = school."id"
        AND feature_override."feature_id" = feature."id"
      WHERE COALESCE(feature_override."enabled", feature."default_enabled")
    ), ARRAY[]::TEXT[])
  FROM public."schools" AS school
  LEFT JOIN public."school_profiles" AS profile ON profile."school_id" = school."id"
  LEFT JOIN LATERAL (
    SELECT branch."id", branch."name", branch."city", branch."state_province"
    FROM public."branches" AS branch
    WHERE branch."school_id" = school."id" AND branch."is_primary" AND branch."is_active"
    ORDER BY branch."created_at", branch."id"
    LIMIT 1
  ) AS primary_branch ON TRUE
  LEFT JOIN LATERAL (
    SELECT session."id", session."name", session."code", session."start_date",
      session."end_date", session."status", session."is_locked"
    FROM public."academic_sessions" AS session
    WHERE session."school_id" = school."id" AND session."is_current"
    ORDER BY session."start_date" DESC, session."id"
    LIMIT 1
  ) AS academic_session ON TRUE
  LEFT JOIN public."websites" AS website ON website."school_id" = school."id"
  LEFT JOIN LATERAL (
    SELECT domain."hostname"::TEXT AS hostname, domain."type", domain."verification_status", domain."certificate_status"
    FROM public."domains" AS domain
    WHERE domain."school_id" = school."id" AND domain."is_primary"
    ORDER BY domain."is_active" DESC, domain."created_at", domain."id"
    LIMIT 1
  ) AS primary_domain ON TRUE
  WHERE school."id" = p_school_id;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_school_detail(UUID) FROM PUBLIC;

ALTER FUNCTION public.platform_dashboard_school_metrics(INTEGER) OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_dashboard_school_growth(INTEGER) OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_dashboard_branch_metrics() OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_dashboard_website_metrics() OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_dashboard_domain_metrics() OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_dashboard_storage_metrics() OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_school_directory(TEXT, TEXT, INTEGER, INTEGER) OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_branch_directory(TEXT, UUID, BOOLEAN, INTEGER, INTEGER) OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_website_directory(TEXT, INTEGER, INTEGER) OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_domain_directory(TEXT, TEXT, TEXT, INTEGER, INTEGER) OWNER TO arclivo_migrator;
ALTER FUNCTION public.platform_school_detail(UUID) OWNER TO arclivo_migrator;

GRANT EXECUTE ON FUNCTION public.platform_dashboard_school_metrics(INTEGER) TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_dashboard_school_growth(INTEGER) TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_dashboard_branch_metrics() TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_dashboard_website_metrics() TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_dashboard_domain_metrics() TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_dashboard_storage_metrics() TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_school_directory(TEXT, TEXT, INTEGER, INTEGER) TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_branch_directory(TEXT, UUID, BOOLEAN, INTEGER, INTEGER) TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_website_directory(TEXT, INTEGER, INTEGER) TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_domain_directory(TEXT, TEXT, TEXT, INTEGER, INTEGER) TO arclivo_app;
GRANT EXECUTE ON FUNCTION public.platform_school_detail(UUID) TO arclivo_app;
