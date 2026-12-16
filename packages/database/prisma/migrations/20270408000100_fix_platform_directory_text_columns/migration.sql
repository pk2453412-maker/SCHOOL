CREATE OR REPLACE FUNCTION public.platform_school_directory(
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

CREATE OR REPLACE FUNCTION public.platform_branch_directory(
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
    page_rows."code"::TEXT,
    page_rows."name"::TEXT,
    page_rows."school_id",
    page_rows.parent_school_name::TEXT,
    page_rows."city"::TEXT,
    page_rows."state_province"::TEXT,
    page_rows."is_primary",
    page_rows."is_active",
    page_rows."created_at"
  FROM page_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_website_directory(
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
    page_rows.parent_school_name::TEXT,
    page_rows.page_count,
    page_rows.published_page_count,
    page_rows.draft_page_count,
    page_rows.has_theme,
    page_rows."updated_at"
  FROM page_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_domain_directory(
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
    page_rows."hostname"::TEXT,
    page_rows."school_id",
    page_rows.parent_school_name::TEXT,
    page_rows."type"::TEXT,
    page_rows."verification_status"::TEXT,
    page_rows."certificate_status"::TEXT,
    page_rows."is_primary",
    page_rows."is_active",
    page_rows."created_at"
  FROM page_rows;
END;
$$;
