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
      filtered."school_code"::TEXT AS school_code,
      filtered."slug"::TEXT AS slug,
      filtered."name"::TEXT AS school_name,
      filtered."status"::TEXT AS status,
      profile."city"::TEXT AS city,
      profile."state_province"::TEXT AS state_province,
      (
        SELECT COUNT(*)::BIGINT FROM public."branches" AS branch
        WHERE branch."school_id" = filtered."id"
      ) AS branch_count,
      (
        SELECT branch."name"::TEXT FROM public."branches" AS branch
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
    page_rows.school_code,
    page_rows.slug,
    page_rows.school_name,
    page_rows.status,
    page_rows.city,
    page_rows.state_province,
    page_rows.branch_count,
    page_rows.primary_branch_name,
    page_rows."created_at"
  FROM page_rows;
END;
$$;
