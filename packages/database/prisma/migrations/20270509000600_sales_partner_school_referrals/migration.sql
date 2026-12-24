ALTER TABLE sales_leads ADD COLUMN referral_partner_user_id uuid REFERENCES users(id) ON DELETE RESTRICT;
CREATE INDEX sales_leads_referral_partner_created_idx ON sales_leads(referral_partner_user_id, created_at DESC)
  WHERE referral_partner_user_id IS NOT NULL;

CREATE FUNCTION public.resolve_sales_partner_referral(p_referral_code text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p.user_id FROM public.sales_partner_profiles p JOIN public.users u ON u.id = p.user_id
  WHERE p.referral_code = upper(trim(p_referral_code)) AND p.status = 'ACTIVE' AND u.status = 'ACTIVE'
    AND EXISTS (
      SELECT 1 FROM public.platform_memberships m JOIN public.platform_role_assignments a ON a.membership_id = m.id
      JOIN public.roles r ON r.id = a.role_id WHERE m.user_id = p.user_id AND m.status = 'ACTIVE' AND a.status = 'ACTIVE'
        AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
    ) LIMIT 1;
$$;
ALTER FUNCTION public.resolve_sales_partner_referral(TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.resolve_sales_partner_referral(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_sales_partner_referral(TEXT) TO arclivo_app;

CREATE FUNCTION public.sales_lead_duplicate_exists(p_school_name text, p_city text, p_email text, p_phone text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.sales_leads l WHERE l.status <> 'LOST'::public."SalesLeadStatus" AND (
      (p_email IS NOT NULL AND lower(l.email) = lower(trim(p_email)))
      OR (lower(trim(l.school_name)) = lower(trim(p_school_name)) AND lower(trim(l.city)) = lower(trim(p_city)))
      OR regexp_replace(l.phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
    )
  );
$$;
ALTER FUNCTION public.sales_lead_duplicate_exists(TEXT,TEXT,TEXT,TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_lead_duplicate_exists(TEXT,TEXT,TEXT,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_lead_duplicate_exists(TEXT,TEXT,TEXT,TEXT) TO arclivo_app;

CREATE OR REPLACE FUNCTION public.capture_sales_partner_school_attribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  permanent_partner_id uuid;
BEGIN
  IF NEW.school_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.school_id IS NOT NULL AND NEW.school_id = OLD.school_id THEN RETURN NEW; END IF;
  SELECT COALESCE(l.referral_partner_user_id, NEW.assigned_to_user_id) INTO permanent_partner_id
    FROM public.sales_leads l WHERE l.id = NEW.lead_id;
  IF permanent_partner_id IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.sales_partner_profiles p WHERE p.user_id = permanent_partner_id) OR EXISTS (
    SELECT 1 FROM public.platform_memberships m
    JOIN public.platform_role_assignments a ON a.membership_id = m.id
    JOIN public.roles r ON r.id = a.role_id
    WHERE m.user_id = permanent_partner_id AND m.status = 'ACTIVE'
      AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
  ) THEN
    INSERT INTO public.sales_partner_school_attributions(school_id, partner_user_id, onboarding_id)
      VALUES (NEW.school_id, permanent_partner_id, NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
ALTER FUNCTION public.capture_sales_partner_school_attribution() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.capture_sales_partner_school_attribution() FROM PUBLIC;

CREATE FUNCTION public.sales_partner_referral_sales_summary(p_referral_code text)
RETURNS TABLE(total_leads bigint, converted_schools bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT count(DISTINCT l.id), count(DISTINCT o.school_id)
  FROM public.sales_partner_profiles p
  LEFT JOIN public.sales_leads l ON l.referral_partner_user_id = p.user_id
  LEFT JOIN public.sales_school_onboarding o ON o.lead_id = l.id AND o.school_id IS NOT NULL
  WHERE p.referral_code = upper(trim(p_referral_code)) AND p.status = 'ACTIVE'
    AND p.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.platform_memberships m JOIN public.platform_role_assignments a ON a.membership_id = m.id
      JOIN public.roles r ON r.id = a.role_id WHERE m.user_id = p.user_id AND m.status = 'ACTIVE'
        AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
    );
$$;
ALTER FUNCTION public.sales_partner_referral_sales_summary(TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_referral_sales_summary(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_referral_sales_summary(TEXT) TO arclivo_app;
