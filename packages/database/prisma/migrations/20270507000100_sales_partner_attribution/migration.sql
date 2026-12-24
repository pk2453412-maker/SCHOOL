CREATE TABLE sales_partner_school_attributions (
  school_id uuid PRIMARY KEY REFERENCES schools(id) ON DELETE RESTRICT,
  partner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  onboarding_id uuid NOT NULL UNIQUE REFERENCES sales_school_onboarding(id) ON DELETE RESTRICT,
  attributed_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX sales_partner_school_attributions_partner_idx
  ON sales_partner_school_attributions(partner_user_id, attributed_at DESC, school_id);
REVOKE ALL ON sales_partner_school_attributions FROM PUBLIC;
GRANT SELECT, INSERT ON sales_partner_school_attributions TO arclivo_migrator;

CREATE FUNCTION public.capture_sales_partner_school_attribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.school_id IS NULL OR NEW.assigned_to_user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.school_id IS NOT NULL AND NEW.school_id = OLD.school_id THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM public.platform_memberships m
    JOIN public.platform_role_assignments a ON a.membership_id = m.id
    JOIN public.roles r ON r.id = a.role_id
    WHERE m.user_id = NEW.assigned_to_user_id AND m.status = 'ACTIVE'
      AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
  ) THEN
    INSERT INTO public.sales_partner_school_attributions(school_id, partner_user_id, onboarding_id)
      VALUES (NEW.school_id, NEW.assigned_to_user_id, NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.capture_sales_partner_school_attribution() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.capture_sales_partner_school_attribution() FROM PUBLIC;
CREATE TRIGGER sales_partner_school_attribution_capture
AFTER INSERT OR UPDATE OF school_id ON sales_school_onboarding FOR EACH ROW
EXECUTE FUNCTION public.capture_sales_partner_school_attribution();

CREATE FUNCTION public.sales_partner_my_schools(p_status text, p_q text, p_offset integer, p_limit integer)
RETURNS TABLE (school_id uuid, school_name text, school_code text, location text, lifecycle text, plan_name text,
  subscription_status text, attributed_at timestamptz, renewal_at timestamptz, total_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT s.id, s.name::text, s.school_code::text, concat_ws(', ', p.city, p.state_province), s.status::text,
    sub.plan_name, sub.status, x.attributed_at, sub.renewal, count(*) OVER ()
  FROM public.sales_partner_school_attributions x
  JOIN public.schools s ON s.id = x.school_id
  LEFT JOIN public.school_profiles p ON p.school_id = s.id
  LEFT JOIN LATERAL (
    SELECT v.configuration->>'name' AS plan_name,
      CASE WHEN a.status = 'TRIALING' AND a.trial_ends_at <= CURRENT_TIMESTAMP OR
                a.status = 'ACTIVE' AND a.current_period_end <= CURRENT_TIMESTAMP THEN 'EXPIRED' ELSE a.status::text END AS status,
      CASE WHEN a.status = 'TRIALING' THEN a.trial_ends_at ELSE a.renewal_at END AS renewal
    FROM public.school_subscriptions a JOIN public.plan_versions v ON v.id = a.plan_version_id
    WHERE a.school_id = s.id ORDER BY (a.status IN ('ACTIVE','TRIALING','PENDING_PAYMENT','PAST_DUE','GRACE_PERIOD')) DESC,
      a.created_at DESC, a.id DESC LIMIT 1
  ) sub ON true
  WHERE x.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.platform_memberships m JOIN public.platform_role_assignments a ON a.membership_id = m.id
      JOIN public.roles r ON r.id = a.role_id
      WHERE m.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid AND m.user_id = x.partner_user_id
        AND m.status = 'ACTIVE' AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP
        AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
    )
    AND (p_status IS NULL OR (p_status = 'SUSPENDED' AND s.status = 'SUSPENDED')
      OR (p_status = 'RENEWING' AND sub.status IN ('ACTIVE','TRIALING') AND sub.renewal BETWEEN CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP + interval '30 days')
      OR sub.status = p_status)
    AND (p_q IS NULL OR position(lower(p_q) IN lower(concat_ws(' ', s.name, s.school_code, p.city, p.state_province))) > 0)
  ORDER BY x.attributed_at DESC, x.school_id
  LIMIT least(greatest(p_limit, 1), 50) OFFSET greatest(p_offset, 0);
$$;
ALTER FUNCTION public.sales_partner_my_schools(TEXT,TEXT,INTEGER,INTEGER) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_my_schools(TEXT,TEXT,INTEGER,INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_my_schools(TEXT,TEXT,INTEGER,INTEGER) TO arclivo_app;

CREATE POLICY partner_attribution_migrator_subscriptions ON school_subscriptions FOR SELECT TO arclivo_migrator
USING (EXISTS (SELECT 1 FROM public.sales_partner_school_attributions x WHERE x.school_id = school_subscriptions.school_id
  AND x.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid));

-- Historical assignments are deliberately not inferred from the current CRM assignee.


CREATE TABLE sales_partner_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(254) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  phone varchar(24) NOT NULL,
  details jsonb NOT NULL,
  tracking_hash varchar(64) NOT NULL UNIQUE,
  status varchar(32) NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','UNDER_REVIEW','INFORMATION_REQUIRED','APPROVED','REJECTED')),
  decision varchar(500),
  decided_by uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE sales_partner_applications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON sales_partner_applications TO arclivo_app;
GRANT SELECT, INSERT ON sales_partner_applications TO arclivo_migrator;
CREATE POLICY sales_partner_application_admin ON sales_partner_applications TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());

CREATE FUNCTION public.submit_partner_application(p_email text, p_name text, p_phone text, p_details jsonb, p_hash text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  INSERT INTO public.sales_partner_applications(email, name, phone, details, tracking_hash)
  SELECT lower(trim(p_email)), trim(p_name), p_phone, p_details, p_hash
    WHERE length(trim(p_name)) BETWEEN 2 AND 160 AND length(p_email) <= 254 AND p_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      AND p_phone ~ '^[+][0-9]{8,15}$' AND p_hash ~ '^[0-9a-f]{64}$' AND pg_column_size(p_details) <= 5000
  ON CONFLICT DO NOTHING;
$$;
ALTER FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT) TO arclivo_app;

CREATE FUNCTION public.sales_partner_application_status(p_hash text)
RETURNS TABLE(status text, decision text, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT a.status::text, a.decision::text, a.updated_at FROM public.sales_partner_applications a
  WHERE a.tracking_hash = p_hash;
$$;
ALTER FUNCTION public.sales_partner_application_status(TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_application_status(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_application_status(TEXT) TO arclivo_app;
