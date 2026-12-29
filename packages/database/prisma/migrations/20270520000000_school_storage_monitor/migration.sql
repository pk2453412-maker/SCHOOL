-- Health reports need school totals, never object keys or file contents.
GRANT SELECT (school_id, category, size_bytes, lifecycle_status) ON file_assets TO arclivo_migrator;
GRANT SELECT (school_id, selection) ON school_access_plans TO arclivo_migrator;
GRANT SELECT (school_id, resource_key, used_value, reserved_value) ON usage_counters TO arclivo_migrator;
GRANT SELECT (school_id, resource_key, amount, status, expires_at) ON usage_reservations TO arclivo_migrator;
CREATE POLICY storage_monitor_assets ON file_assets FOR SELECT TO arclivo_migrator
  USING ((SELECT public.company_admin_database_context()));
CREATE POLICY storage_monitor_terms ON school_access_plans FOR SELECT TO arclivo_migrator
  USING ((SELECT public.company_admin_database_context()));
CREATE POLICY storage_monitor_counters ON usage_counters FOR SELECT TO arclivo_migrator
  USING (resource_key = 'storageBytes' AND (SELECT public.company_admin_database_context()));
CREATE POLICY storage_monitor_holds ON usage_reservations FOR SELECT TO arclivo_migrator
  USING (resource_key = 'storageBytes' AND (SELECT public.company_admin_database_context()));

CREATE FUNCTION public.company_storage_metrics()
RETURNS TABLE(school_id uuid, categories jsonb, terms jsonb, reserved text, counter_used text, counter_reserved text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NOT public.company_admin_database_context() THEN
    RAISE EXCEPTION 'Verified company administrator required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH files AS (
    SELECT a.school_id, a.category::text AS category, sum(a.size_bytes)::text AS bytes, count(*) AS count
    FROM public.file_assets a WHERE a.lifecycle_status IN ('ACTIVE','UPLOADING')
    GROUP BY a.school_id, a.category
  ), totals AS (
    SELECT f.school_id, jsonb_agg(jsonb_build_object('category',f.category,'bytes',f.bytes,'count',f.count)) AS items
    FROM files f GROUP BY f.school_id
  ), holds AS (
    SELECT r.school_id, sum(r.amount::numeric)::text AS bytes FROM public.usage_reservations r
    WHERE r.resource_key = 'storageBytes' AND r.status = 'RESERVED' AND r.expires_at > statement_timestamp()
    GROUP BY r.school_id
  ), counters AS (
    SELECT c.school_id, c.used_value, c.reserved_value FROM public.usage_counters c WHERE c.resource_key = 'storageBytes'
  )
  SELECT coalesce(t.school_id,h.school_id,p.school_id,c.school_id), t.items, p.selection->'storage',
    h.bytes, c.used_value::text, c.reserved_value::text
  FROM totals t FULL JOIN holds h ON h.school_id=t.school_id
  FULL JOIN public.school_access_plans p ON p.school_id=coalesce(t.school_id,h.school_id)
  FULL JOIN counters c ON c.school_id=coalesce(t.school_id,h.school_id,p.school_id);
END;
$$;
ALTER FUNCTION public.company_storage_metrics() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_storage_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_storage_metrics() TO arclivo_app;
