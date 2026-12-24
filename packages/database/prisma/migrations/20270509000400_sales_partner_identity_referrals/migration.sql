CREATE SEQUENCE sales_partner_public_id_seq START WITH 1;

CREATE TABLE sales_partner_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  partner_id varchar(24) NOT NULL UNIQUE,
  referral_code varchar(24) NOT NULL UNIQUE,
  state varchar(80),
  district varchar(80),
  city varchar(80),
  postal_code varchar(16),
  preferred_language varchar(16) NOT NULL DEFAULT 'en',
  sales_experience varchar(500),
  working_area varchar(160),
  status varchar(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX sales_partner_profiles_status_idx ON sales_partner_profiles(status, partner_id);
ALTER TABLE sales_partner_profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON sales_partner_profiles TO arclivo_app;
GRANT UPDATE (state, district, city, postal_code, preferred_language, sales_experience, working_area, updated_at)
  ON sales_partner_profiles TO arclivo_app;
CREATE POLICY sales_partner_profile_read ON sales_partner_profiles FOR SELECT TO arclivo_app
  USING (user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY sales_partner_profile_update ON sales_partner_profiles FOR UPDATE TO arclivo_app
  USING (user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context())
  WITH CHECK (user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
GRANT SELECT, INSERT ON sales_partner_profiles TO arclivo_migrator;

CREATE FUNCTION public.ensure_sales_partner_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  target_user uuid;
  target_role_key text;
  target_membership_status text;
  next_number bigint;
BEGIN
  SELECT m.user_id, r.key, m.status::text INTO target_user, target_role_key, target_membership_status
    FROM public.platform_memberships m JOIN public.roles r ON r.id = NEW.role_id
    WHERE m.id = NEW.membership_id;
  IF target_role_key <> 'SALES_EXECUTIVE' OR target_membership_status <> 'ACTIVE' OR NEW.status <> 'ACTIVE' THEN RETURN NEW; END IF;
  next_number := nextval('public.sales_partner_public_id_seq');
  INSERT INTO public.sales_partner_profiles(user_id, partner_id, referral_code)
    VALUES (target_user, 'ARC-SP-' || lpad(next_number::text, 6, '0'), 'ARC' || upper(substr(md5(target_user::text), 1, 12)))
    ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.ensure_sales_partner_profile() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.ensure_sales_partner_profile() FROM PUBLIC;
CREATE TRIGGER sales_partner_profile_assignment_capture
AFTER INSERT OR UPDATE OF status, role_id ON platform_role_assignments
FOR EACH ROW EXECUTE FUNCTION public.ensure_sales_partner_profile();

WITH eligible AS (
  SELECT DISTINCT m.user_id, row_number() OVER (ORDER BY m.user_id) AS row_number
  FROM platform_memberships m
  JOIN platform_role_assignments a ON a.membership_id = m.id
  JOIN roles r ON r.id = a.role_id
  WHERE m.status = 'ACTIVE' AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP
    AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
    AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
)
INSERT INTO sales_partner_profiles(user_id, partner_id, referral_code)
SELECT user_id, 'ARC-SP-' || lpad(row_number::text, 6, '0'), 'ARC' || upper(substr(md5(user_id::text), 1, 12)) FROM eligible;
SELECT setval('sales_partner_public_id_seq', greatest((SELECT count(*) FROM sales_partner_profiles), 1), (SELECT count(*) > 0 FROM sales_partner_profiles));

ALTER TABLE sales_partner_applications ADD COLUMN referral_code varchar(24)
  REFERENCES sales_partner_profiles(referral_code) ON DELETE SET NULL;
CREATE INDEX sales_partner_applications_referral_status_idx ON sales_partner_applications(referral_code, status, created_at DESC);

DROP FUNCTION public.submit_partner_application(TEXT, TEXT, TEXT, JSONB, TEXT);
CREATE FUNCTION public.submit_partner_application(p_email text, p_name text, p_phone text, p_details jsonb, p_hash text, p_referral_code text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  created_application_id uuid;
  accepted_referral_code text;
BEGIN
  IF length(trim(p_name)) NOT BETWEEN 2 AND 160 OR length(p_email) > 254
     OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     OR p_phone !~ '^[+][0-9]{8,15}$' OR p_hash !~ '^[0-9a-f]{64}$'
     OR pg_column_size(p_details) > 5000 THEN
    RETURN 'INVALID';
  END IF;
  IF p_referral_code IS NOT NULL THEN
    SELECT p.referral_code INTO accepted_referral_code FROM public.sales_partner_profiles p
      WHERE p.referral_code = upper(trim(p_referral_code)) AND p.status = 'ACTIVE'
        AND EXISTS (
          SELECT 1 FROM public.platform_memberships m JOIN public.platform_role_assignments a ON a.membership_id = m.id
          JOIN public.roles r ON r.id = a.role_id WHERE m.user_id = p.user_id AND m.status = 'ACTIVE'
            AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
            AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
        );
    IF accepted_referral_code IS NULL THEN RETURN 'INVALID_REFERRAL'; END IF;
  END IF;
  INSERT INTO public.sales_partner_applications(email, name, phone, details, tracking_hash, referral_code)
  VALUES (lower(trim(p_email)), trim(p_name), p_phone, p_details, p_hash, accepted_referral_code)
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO created_application_id;
  IF created_application_id IS NULL THEN RETURN 'DUPLICATE'; END IF;
  RETURN 'CREATED';
END;
$$;
ALTER FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT,TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT,TEXT) TO arclivo_app;

CREATE FUNCTION public.sales_partner_public_identity(p_partner_id text)
RETURNS TABLE(partner_id text, display_name text, territory text, verification_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p.partner_id::text, u.display_name::text, concat_ws(', ', p.city, p.district, p.state)::text,
    CASE WHEN p.status <> 'ACTIVE' THEN 'SUSPENDED'
      WHEN u.status::text <> 'ACTIVE' THEN 'REVOKED'
      WHEN EXISTS (
        SELECT 1 FROM public.platform_memberships m JOIN public.platform_role_assignments a ON a.membership_id = m.id
        JOIN public.roles r ON r.id = a.role_id
        WHERE m.user_id = p.user_id AND m.status = 'ACTIVE' AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP
          AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
          AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
      ) THEN 'VALID' ELSE 'REVOKED' END
  FROM public.sales_partner_profiles p JOIN public.users u ON u.id = p.user_id
  WHERE p.partner_id = upper(trim(p_partner_id));
$$;
ALTER FUNCTION public.sales_partner_public_identity(TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_public_identity(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_public_identity(TEXT) TO arclivo_app;

CREATE FUNCTION public.sales_partner_attributed_school_count(p_user_id uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT count(*) FROM public.sales_partner_school_attributions x
  WHERE x.partner_user_id = p_user_id
    AND (public.company_admin_database_context()
      OR p_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);
$$;
ALTER FUNCTION public.sales_partner_attributed_school_count(uuid) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_attributed_school_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_attributed_school_count(uuid) TO arclivo_app;

CREATE FUNCTION public.sales_partner_referral_application_counts(p_referral_code text)
RETURNS TABLE(submitted bigint, under_review bigint, approved bigint, rejected bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT count(*),
    count(*) FILTER (WHERE a.status IN ('SUBMITTED','UNDER_REVIEW','INFORMATION_REQUIRED')),
    count(*) FILTER (WHERE a.status = 'APPROVED'),
    count(*) FILTER (WHERE a.status = 'REJECTED')
  FROM public.sales_partner_applications a
  JOIN public.sales_partner_profiles p ON p.referral_code = a.referral_code AND p.status = 'ACTIVE'
  WHERE p.referral_code = upper(trim(p_referral_code))
    AND p.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.platform_memberships m JOIN public.platform_role_assignments r ON r.membership_id = m.id
      JOIN public.roles role_row ON role_row.id = r.role_id WHERE m.user_id = p.user_id AND m.status = 'ACTIVE'
        AND r.status = 'ACTIVE' AND r.starts_at <= CURRENT_TIMESTAMP AND (r.expires_at IS NULL OR r.expires_at > CURRENT_TIMESTAMP)
        AND role_row.context = 'PLATFORM' AND role_row.key = 'SALES_EXECUTIVE' AND role_row.is_system AND role_row.is_active AND role_row.archived_at IS NULL
    );
$$;
ALTER FUNCTION public.sales_partner_referral_application_counts(TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_referral_application_counts(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_referral_application_counts(TEXT) TO arclivo_app;

CREATE FUNCTION public.resubmit_partner_application(p_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  target_status text;
BEGIN
  IF p_hash !~ '^[0-9a-f]{64}$' THEN RETURN 'NOT_FOUND'; END IF;
  SELECT status INTO target_status FROM public.sales_partner_applications WHERE tracking_hash = p_hash FOR UPDATE;
  IF target_status IS NULL THEN RETURN 'NOT_FOUND'; END IF;
  IF target_status <> 'REJECTED' THEN RETURN 'NOT_REJECTED'; END IF;
  UPDATE public.sales_partner_applications SET status = 'SUBMITTED', decision = NULL, decided_by = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE tracking_hash = p_hash AND status = 'REJECTED';
  RETURN 'RESUBMITTED';
END;
$$;
ALTER FUNCTION public.resubmit_partner_application(TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.resubmit_partner_application(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resubmit_partner_application(TEXT) TO arclivo_app;
