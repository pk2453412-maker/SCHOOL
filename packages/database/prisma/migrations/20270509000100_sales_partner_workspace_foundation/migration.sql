-- Sales Partner workspace: indexed duplicate lookup and safe attributed-school detail reads.

CREATE INDEX IF NOT EXISTS sales_leads_active_phone_digits_idx
  ON sales_leads (regexp_replace(phone, '[^0-9]', '', 'g'))
  WHERE status <> 'LOST'::"SalesLeadStatus";

CREATE OR REPLACE FUNCTION public.sales_partner_my_schools(p_status text, p_q text, p_offset integer, p_limit integer)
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
    AND (p_q IS NULL OR position(lower(p_q) IN lower(concat_ws(' ', s.id::text, s.name, s.school_code, p.city, p.state_province))) > 0)
  ORDER BY x.attributed_at DESC, x.school_id
  LIMIT least(greatest(p_limit, 1), 50) OFFSET greatest(p_offset, 0);
$$;
ALTER FUNCTION public.sales_partner_my_schools(TEXT,TEXT,INTEGER,INTEGER) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.sales_partner_my_schools(TEXT,TEXT,INTEGER,INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_partner_my_schools(TEXT,TEXT,INTEGER,INTEGER) TO arclivo_app;
