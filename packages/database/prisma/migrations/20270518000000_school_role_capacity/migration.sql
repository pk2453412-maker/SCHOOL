-- Covers every assignment writer, including invitation acceptance and reactivation.
-- The migration role can read all branches while the caller remains tenant-scoped.
GRANT SELECT ON school_access_plans TO arclivo_migrator;
CREATE POLICY plan_capacity_read ON school_access_plans FOR SELECT TO arclivo_migrator USING (true);

CREATE FUNCTION public.enforce_school_role_capacity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  config jsonb;
  selected_key text;
  seat_limit integer;
  used integer;
BEGIN
  IF NEW.status <> 'ACTIVE' OR NEW.expires_at <= CURRENT_TIMESTAMP THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('school-plan:' || NEW.school_id::text, 0));
  SELECT selection INTO config FROM public.school_access_plans WHERE school_id = NEW.school_id;
  IF config IS NULL THEN RETURN NEW; END IF;

  SELECT CASE WHEN r.is_system THEN r.key ELSE r.id::text END INTO selected_key
    FROM public.roles r WHERE r.id = NEW.role_id AND r.context = 'SCHOOL'
    AND (r.school_id IS NULL OR r.school_id = NEW.school_id);
  IF selected_key IS NULL OR NOT (config->'roles' ? selected_key) THEN
    RAISE EXCEPTION 'Role unavailable in this school plan' USING ERRCODE = '23514';
  END IF;
  seat_limit := (config->'roleLimits'->>selected_key)::integer;
  IF seat_limit IS NULL THEN RETURN NEW; END IF;

  -- A second branch for the same login occupies the same seat.
  SELECT count(DISTINCT a.membership_id) INTO used FROM public.school_role_assignments a
    WHERE a.school_id = NEW.school_id AND a.role_id = NEW.role_id
      AND a.status = 'ACTIVE' AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      AND a.membership_id <> NEW.membership_id AND a.id <> NEW.id;
  IF used >= seat_limit THEN
    RAISE EXCEPTION 'School role user limit reached' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.enforce_school_role_capacity() FROM PUBLIC;
ALTER FUNCTION public.enforce_school_role_capacity() OWNER TO arclivo_migrator;
CREATE TRIGGER school_plan_role_capacity
BEFORE INSERT OR UPDATE OF school_id, membership_id, role_id, status, expires_at
ON school_role_assignments FOR EACH ROW EXECUTE FUNCTION public.enforce_school_role_capacity();
