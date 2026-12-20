-- Keep the general audit table insert-only for the application runtime.
-- The library service supplies the library IDs after checking the caller's branch grants.
CREATE FUNCTION public.read_library_operation_history(
  p_action text,
  p_library_ids text[]
)
RETURNS TABLE (id uuid, entity_id text, metadata jsonb, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT a.id, a.entity_id::text, a.metadata, a.created_at
  FROM public.audit_logs AS a
  WHERE a.school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid
    AND NULLIF(current_setting('app.current_actor_membership_id', true), '') IS NOT NULL
    AND a.entity_type = 'library'
    AND a.action = p_action
    AND p_action IN ('library.acquisition_received', 'library.stock_verification')
    AND (p_library_ids IS NULL OR a.entity_id = ANY(p_library_ids))
  ORDER BY a.created_at DESC, a.id DESC
  LIMIT CASE WHEN p_action = 'library.stock_verification' THEN 30 ELSE 50 END;
$$;

REVOKE ALL ON FUNCTION public.read_library_operation_history(text, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_library_operation_history(text, text[]) TO arclivo_app;
