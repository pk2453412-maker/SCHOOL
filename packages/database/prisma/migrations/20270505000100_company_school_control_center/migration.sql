CREATE TABLE company_school_management (
  school_id uuid PRIMARY KEY REFERENCES schools (id) ON DELETE RESTRICT,
  district varchar(120),
  udise varchar(11) UNIQUE CHECK (udise IS NULL OR udise ~ '^[0-9]{11}$'),
  medium varchar(80),
  short_name varchar(80),
  demo_expires_at timestamptz(3),
  onboarding jsonb NOT NULL DEFAULT '{}',
  lifecycle jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE company_school_drafts (
  membership_id uuid PRIMARY KEY REFERENCES platform_memberships (id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE company_school_management ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_school_drafts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON company_school_management TO arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON company_school_drafts TO arclivo_app;
GRANT SELECT ON company_school_management TO arclivo_migrator;
CREATE POLICY company_school_management_admin ON company_school_management TO arclivo_app
  USING (public.company_admin_database_context()) WITH CHECK (public.company_admin_database_context());
CREATE POLICY company_school_management_migrator ON company_school_management FOR SELECT TO arclivo_migrator
  USING (public.company_admin_database_context());
CREATE POLICY company_school_drafts_owner ON company_school_drafts TO arclivo_app
  USING (public.company_admin_database_context() AND membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid)
  WITH CHECK (public.company_admin_database_context() AND membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid);

WITH permissions_to_enable (module, action, label, risk) AS (VALUES
  ('platform.schools', 'manage', 'Edit school profiles and academic setup', 'HIGH'),
  ('platform.schools', 'onboarding.manage', 'Manage school onboarding', 'HIGH'),
  ('platform.schools', 'features.manage', 'Configure school module overrides', 'HIGH'),
  ('platform.schools', 'archive', 'Archive and restore school records', 'CRITICAL'),
  ('platform.schools', 'communicate', 'Send reviewed school communications', 'HIGH'),
  ('platform.schools', 'accounts.manage', 'Manage school owner and administrator assignments', 'CRITICAL'),
  ('platform.schools', 'reports.export', 'Export school network reports', 'HIGH'),
  ('platform.schools', 'documents.manage', 'Manage private school documents', 'HIGH'),
  ('platform.subscriptions', 'trials.manage', 'Manage school trials', 'HIGH')
), saved AS (
  INSERT INTO permissions(id, key, display_name, description, module, action, allowed_scopes, contexts, risk, delegable, status, updated_at)
  SELECT gen_random_uuid(), module || '.' || action, label, label, module, action,
    ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], risk::"PermissionRisk", false, 'IMPLEMENTED', CURRENT_TIMESTAMP
  FROM permissions_to_enable WHERE true
  ON CONFLICT (key) DO UPDATE SET status = 'IMPLEMENTED', updated_at = CURRENT_TIMESTAMP
  RETURNING id
)
INSERT INTO role_permissions(id, role_id, permission_id, allowed_scopes)
SELECT gen_random_uuid(), r.id, p.id, ARRAY['PLATFORM'::"AuthorizationScope"]
FROM roles r CROSS JOIN saved p WHERE r.key = 'SUPER_ADMIN' AND r.context = 'PLATFORM' AND r.is_system AND r.school_id IS NULL
ON CONFLICT (role_id, permission_id) DO NOTHING;
UPDATE authorization_versions SET version = version + 1 WHERE scope_key = 'PLATFORM';

CREATE FUNCTION public.company_school_udise_taken(p_code text, p_school uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT public.company_admin_database_context() AND EXISTS (
    SELECT 1 FROM public.company_school_management WHERE udise = p_code AND school_id <> p_school
  );
$$;
ALTER FUNCTION public.company_school_udise_taken(TEXT, UUID) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_udise_taken(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_udise_taken(TEXT, UUID) TO arclivo_app;

GRANT SELECT ON school_subscriptions, subscription_plans, plan_versions, sales_school_onboarding, school_applications, school_role_assignments TO arclivo_migrator;
CREATE POLICY company_directory_subscription_read ON school_subscriptions FOR SELECT TO arclivo_migrator
  USING (public.company_admin_database_context());
CREATE POLICY company_directory_sales_read ON sales_school_onboarding FOR SELECT TO arclivo_migrator
  USING (public.company_admin_database_context());
CREATE POLICY company_directory_app_read ON school_applications FOR SELECT TO arclivo_migrator
  USING (public.company_admin_database_context());


CREATE FUNCTION public.company_school_capacity_state(p_school uuid, p_limits jsonb)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  WITH usage_data(metric, used) AS (
    SELECT 'activeStudents', count(*)::numeric FROM public.students
      WHERE school_id = p_school AND archived_at IS NULL AND status = 'ACTIVE'
    UNION ALL SELECT 'staff', count(*)::numeric FROM public.employees WHERE school_id = p_school AND archived_at IS NULL
    UNION ALL SELECT 'teachers', count(*)::numeric FROM public.employees WHERE school_id = p_school AND archived_at IS NULL AND is_teacher
    UNION ALL SELECT 'branches', count(*)::numeric FROM public.branches WHERE school_id = p_school AND is_active
    UNION ALL SELECT 'storageBytes', coalesce(sum(size_bytes), 0)::numeric FROM public.file_assets WHERE school_id = p_school AND lifecycle_status IN ('ACTIVE','UPLOADING')
    UNION ALL SELECT 'websitePages', count(*)::numeric FROM public.website_pages WHERE school_id = p_school AND status <> 'ARCHIVED'
  ), limits AS (
    SELECT used, CASE WHEN p_limits->>metric ~ '^[0-9]{1,19}$' THEN (p_limits->>metric)::numeric END AS capacity
    FROM usage_data
  )
  SELECT CASE
    WHEN bool_or(used >= capacity) THEN 'AT_LIMIT'
    WHEN bool_or(used * 10 >= capacity * 8) THEN 'APPROACHING'
    ELSE 'AVAILABLE'
  END
  FROM limits;
$$;
ALTER FUNCTION public.company_school_capacity_state(UUID, JSONB) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_capacity_state(UUID, JSONB) FROM PUBLIC;

CREATE FUNCTION public.company_school_catalog(p_filter jsonb, p_limit integer, p_offset integer)
RETURNS TABLE (total bigint, items jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH matched AS MATERIALIZED (
    SELECT s.id, s.name, s.school_code AS code, s.status::text AS status, s.created_at,
      p.city, p.state_province AS state, m.district, p.school_type::text AS type, p.education_board AS board,
      p.email, p.phone, owner.display_name AS owner, s.slug, sub.plan,
      CASE WHEN sub.status IN ('ACTIVE','TRIALING') AND (CASE WHEN sub.status = 'TRIALING' THEN sub.trial_ends_at ELSE sub.current_period_end END) <= CURRENT_TIMESTAMP
           THEN 'EXPIRED' ELSE sub.status END AS subscription,
      CASE WHEN sub.status = 'TRIALING' THEN sub.trial_ends_at ELSE sub.renewal_at END AS renewal,
      partner.display_name AS partner, m.demo_expires_at, m.onboarding->>'responsible' AS responsible, m.onboarding->>'followUp' AS follow_up, w.id AS website_id, w.publication_status::text AS website,
      app.id AS application_id, app.application_status, app.application_code
    FROM public.schools s
    LEFT JOIN public.school_profiles p ON p.school_id = s.id
    LEFT JOIN public.company_school_management m ON m.school_id = s.id
    LEFT JOIN LATERAL (
      SELECT v.configuration->>'name' AS plan, r.status::text AS status, r.trial_ends_at, r.current_period_end, r.renewal_at, sp.code, v.configuration->'limits' AS limits
      FROM public.school_subscriptions r JOIN public.plan_versions v ON v.id = r.plan_version_id
      JOIN public.subscription_plans sp ON sp.id = v.plan_id
      WHERE r.school_id = s.id
      ORDER BY CASE WHEN r.status IN ('TRIALING','ACTIVE','GRACE_PERIOD','PAST_DUE','PENDING_PAYMENT') THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC LIMIT 1
    ) sub ON true
    LEFT JOIN LATERAL (
      SELECT u.display_name FROM public.school_memberships sm JOIN public.users u ON u.id = sm.user_id
      WHERE sm.school_id = s.id AND sm.membership_type = 'SCHOOL_OWNER' AND sm.status = 'ACTIVE' AND u.status = 'ACTIVE'
        AND EXISTS (SELECT 1 FROM public.school_role_assignments a JOIN public.roles r ON r.id = a.role_id
          WHERE a.school_id = s.id AND a.membership_id = sm.id AND a.status = 'ACTIVE'
            AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
            AND r.key = 'SCHOOL_OWNER' AND r.context = 'SCHOOL' AND r.is_active AND r.archived_at IS NULL)
      ORDER BY sm.created_at, sm.id LIMIT 1
    ) owner ON true
    LEFT JOIN public.sales_school_onboarding o ON o.school_id = s.id
    LEFT JOIN public.users partner ON partner.id = o.assigned_to_user_id
    LEFT JOIN public.websites w ON w.school_id = s.id
    LEFT JOIN LATERAL (
      SELECT a.id, a.status::text AS application_status, a.application_name AS application_code
      FROM public.school_applications a WHERE a.school_id = s.id
      ORDER BY a.updated_at DESC, a.id DESC LIMIT 1
    ) app ON true
    WHERE public.company_admin_database_context()
      AND CASE WHEN p_filter->>'demo' = 'only' THEN m.demo_expires_at IS NOT NULL ELSE m.demo_expires_at IS NULL END
      AND (p_filter->'ids' IS NULL OR p_filter->'ids' ? s.id::text)
      AND CASE WHEN p_filter->>'capacity' IS NULL THEN true
        ELSE public.company_school_capacity_state(s.id, sub.limits) = p_filter->>'capacity' END
      AND (p_filter->>'followUp' IS NULL OR (NULLIF(m.onboarding->>'followUp', '') IS NOT NULL
        AND (p_filter->>'followUp' = 'scheduled' OR (m.onboarding->>'followUp') <= to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD'))))
      AND (p_filter->>'status' IS NULL OR s.status::text = p_filter->>'status')
      AND (p_filter->>'state' IS NULL OR lower(p.state_province) = lower(p_filter->>'state'))
      AND (p_filter->>'city' IS NULL OR lower(p.city) = lower(p_filter->>'city'))
      AND (p_filter->>'district' IS NULL OR lower(m.district) = lower(p_filter->>'district'))
      AND (p_filter->>'type' IS NULL OR p.school_type::text = p_filter->>'type')
      AND (p_filter->>'board' IS NULL OR lower(p.education_board) = lower(p_filter->>'board'))
      AND (p_filter->>'plan' IS NULL OR lower(sub.code) = lower(p_filter->>'plan'))
      AND (p_filter->>'from' IS NULL OR s.created_at >= (p_filter->>'from')::date::timestamp AT TIME ZONE 'UTC')
      AND (p_filter->>'to' IS NULL OR s.created_at < ((p_filter->>'to')::date + 1)::timestamp AT TIME ZONE 'UTC')
      AND (p_filter->>'subscription' IS NULL OR
        CASE WHEN sub.status IN ('ACTIVE','TRIALING') AND (CASE WHEN sub.status = 'TRIALING' THEN sub.trial_ends_at ELSE sub.current_period_end END) <= CURRENT_TIMESTAMP THEN 'EXPIRED' ELSE sub.status END = p_filter->>'subscription')
      AND (p_filter->>'due' IS NULL OR (
        sub.status IN ('ACTIVE','TRIALING','GRACE_PERIOD','PAST_DUE') AND
        (CASE WHEN sub.status = 'TRIALING' THEN sub.trial_ends_at ELSE sub.renewal_at END) >= CURRENT_TIMESTAMP AND
        (CASE WHEN sub.status = 'TRIALING' THEN sub.trial_ends_at ELSE sub.renewal_at END) < CURRENT_TIMESTAMP + (p_filter->>'due')::integer * interval '1 day'))
      AND (p_filter->>'source' IS NULL OR (p_filter->>'source' = 'partner' AND o.assigned_to_user_id IS NOT NULL)
        OR (p_filter->>'source' = 'direct' AND o.assigned_to_user_id IS NULL AND m.onboarding->'intake'->>'acquisition' = 'DIRECT')
        OR (p_filter->>'source' = 'unattributed' AND o.assigned_to_user_id IS NULL))
      AND (p_filter->>'owner' IS NULL OR (p_filter->>'owner' = 'missing' AND owner.display_name IS NULL))
      AND (p_filter->>'website' IS NULL OR coalesce(w.publication_status::text, 'MISSING') = p_filter->>'website')
      AND (p_filter->>'app' IS NULL OR coalesce(app.application_status, 'MISSING') = p_filter->>'app')
      AND (p_filter->>'q' IS NULL OR position(lower(p_filter->>'q') IN lower(concat_ws(' ', s.name, s.school_code, s.slug,
        p.email, p.phone, p.city, p.state_province, m.district, m.udise, owner.display_name, partner.display_name, o.reference_code, app.application_code))) > 0
        OR EXISTS (SELECT 1 FROM public.domains d WHERE d.school_id = s.id AND position(lower(p_filter->>'q') IN lower(d.hostname)) > 0))
  ), page AS (
    SELECT matched.*, row_number() OVER (ORDER BY
      CASE WHEN p_filter->>'sort' = 'name' THEN lower(name) END,
      CASE WHEN p_filter->>'sort' = 'renewal' THEN renewal END NULLS LAST,
      created_at DESC, id) AS rank
    FROM matched
    ORDER BY rank
    OFFSET greatest(p_offset, 0) LIMIT least(greatest(p_limit, 1), 5000)
  )
  SELECT (SELECT count(*) FROM matched),
    coalesce((SELECT jsonb_agg(to_jsonb(page) - 'rank' || jsonb_build_object('branches',
      (SELECT count(*) FROM public.branches b WHERE b.school_id = page.id)) ORDER BY page.rank) FROM page), '[]'::jsonb);
$$;
ALTER FUNCTION public.company_school_catalog(JSONB, INTEGER, INTEGER) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_catalog(JSONB, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_catalog(JSONB, INTEGER, INTEGER) TO arclivo_app;

CREATE INDEX company_school_subscription_lookup ON school_subscriptions (school_id, created_at DESC, id);
CREATE INDEX company_school_profile_location ON school_profiles (lower(state_province), lower(city));
CREATE INDEX company_school_management_district ON company_school_management (lower(district));


CREATE FUNCTION public.company_school_duplicates(p_query jsonb)
RETURNS TABLE (id uuid, name text, code text, match text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT s.id, s.name::text, s.school_code::text,
    CASE WHEN lower(s.school_code) = lower(p_query->>'schoolCode') OR s.slug = lower(p_query->>'slug') OR m.udise = p_query->>'udise'
      THEN 'Conflicting identifier' ELSE 'Review possible match' END
  FROM public.schools s
  LEFT JOIN public.school_profiles p ON p.school_id = s.id
  LEFT JOIN public.company_school_management m ON m.school_id = s.id
  WHERE public.company_admin_database_context() AND (
    lower(s.school_code) = lower(p_query->>'schoolCode') OR s.slug = lower(p_query->>'slug') OR m.udise = p_query->>'udise'
    OR lower(s.name) = lower(p_query->>'name') OR lower(p.email) = lower(p_query->>'email')
    OR (p_query->>'phone' IS NOT NULL AND regexp_replace(p.phone, '[^0-9]', '', 'g') = regexp_replace(p_query->>'phone', '[^0-9]', '', 'g'))
    OR lower(p.registration_number) = lower(p_query->>'registrationNumber')
    OR lower(p.address_line_1) = lower(p_query->>'addressLine1')
  )
  ORDER BY 4, s.name, s.id LIMIT 12;
$$;
ALTER FUNCTION public.company_school_duplicates(JSONB) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_duplicates(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_duplicates(JSONB) TO arclivo_app;

CREATE TABLE company_school_documents (
  id uuid PRIMARY KEY,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  asset_id uuid NOT NULL UNIQUE,
  UNIQUE (asset_id, school_id),
  family_id uuid NOT NULL,
  version integer NOT NULL CHECK(version > 0),
  category varchar(24) NOT NULL,
  reference varchar(120) NOT NULL,
  issued date,
  expires date,
  verified_at timestamptz(3),
  superseded_at timestamptz(3),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id, school_id) REFERENCES file_assets (id, school_id) ON DELETE RESTRICT,
  UNIQUE(school_id, family_id, version)
);
CREATE UNIQUE INDEX company_school_document_latest ON company_school_documents (school_id, family_id) WHERE superseded_at IS NULL;
CREATE INDEX company_school_documents_by_school ON company_school_documents (school_id, created_at DESC);
ALTER TABLE company_school_documents ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON company_school_documents TO arclivo_app;
CREATE POLICY company_school_documents_admin ON company_school_documents TO arclivo_app
  USING (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid)
  WITH CHECK (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid);

CREATE FUNCTION public.company_school_distribution()
RETURNS TABLE (group_name text, filter_key text, filter_label text, school_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH school_data AS MATERIALIZED (
    SELECT s.status::text AS status, NULLIF(trim(p.state_province), '') AS state,
      NULLIF(trim(m.district), '') AS district, selected.code, selected.plan, NULLIF(trim(p.education_board), '') AS board
    FROM public.schools s
    LEFT JOIN public.school_profiles p ON p.school_id = s.id
    LEFT JOIN public.company_school_management m ON m.school_id = s.id
    LEFT JOIN LATERAL (
      SELECT sp.code, coalesce(v.configuration->>'name', sp.code) AS plan
      FROM public.school_subscriptions sub JOIN public.plan_versions v ON v.id = sub.plan_version_id
      JOIN public.subscription_plans sp ON sp.id = v.plan_id
      WHERE sub.school_id = s.id
      ORDER BY CASE WHEN sub.status IN ('TRIALING','ACTIVE','GRACE_PERIOD','PAST_DUE','PENDING_PAYMENT') THEN 0 ELSE 1 END,
        sub.created_at DESC, sub.id DESC LIMIT 1
    ) selected ON true
    WHERE public.company_admin_database_context() AND m.demo_expires_at IS NULL
  ), grouped AS (
    SELECT 'status' AS class, status AS key, status AS label, count(*) AS count FROM school_data GROUP BY status
    UNION ALL SELECT 'state', lower(state), min(state), count(*) FROM school_data WHERE state IS NOT NULL GROUP BY lower(state)
    UNION ALL SELECT 'district', lower(district), min(district), count(*) FROM school_data WHERE district IS NOT NULL GROUP BY lower(district)
    UNION ALL SELECT 'board', lower(board), min(board), count(*) FROM school_data WHERE board IS NOT NULL GROUP BY lower(board)
    UNION ALL SELECT 'plan', code, min(plan), count(*) FROM school_data WHERE code IS NOT NULL GROUP BY code
  )
  SELECT class, key, label, count FROM grouped ORDER BY class, count DESC, label;
$$;
ALTER FUNCTION public.company_school_distribution() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_distribution() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_distribution() TO arclivo_app;

ALTER TABLE school_role_assignments ALTER COLUMN assigned_by_membership_id DROP NOT NULL;
ALTER TABLE school_role_assignments
  ADD COLUMN assigned_by_platform_membership_id uuid REFERENCES platform_memberships(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT school_assignment_single_actor
    CHECK (num_nonnulls(assigned_by_membership_id, assigned_by_platform_membership_id) = 1);

CREATE TABLE company_school_account_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  issuer_id uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  issuer_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  email varchar(254) NOT NULL,
  display_name varchar(200) NOT NULL,
  role_key varchar(40) NOT NULL CHECK (role_key IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'BRANCH_ADMIN')),
  branch_id uuid,
  FOREIGN KEY (branch_id, school_id) REFERENCES branches(id, school_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CHECK ((role_key = 'BRANCH_ADMIN') = (branch_id IS NOT NULL)),
  token_hash varchar(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz(3) NOT NULL,
  accepted_at timestamptz(3),
  revoked_at timestamptz(3),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (num_nonnulls(accepted_at, revoked_at) <= 1)
);
CREATE INDEX company_school_account_invitations_recent ON company_school_account_invitations (school_id, created_at DESC);
CREATE UNIQUE INDEX company_school_account_invitation_pending ON company_school_account_invitations (school_id, email, role_key, coalesce(branch_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE accepted_at IS NULL AND revoked_at IS NULL;
ALTER TABLE company_school_account_invitations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON company_school_account_invitations TO arclivo_app, arclivo_migrator;
CREATE POLICY company_school_invitation_admin ON company_school_account_invitations TO arclivo_app
  USING (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid)
  WITH CHECK (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid);
CREATE POLICY company_school_invitation_resolver ON company_school_account_invitations TO arclivo_migrator
  USING (token_hash = current_setting('app.company_invitation_hash', true))
  WITH CHECK (token_hash = current_setting('app.company_invitation_hash', true));

GRANT INSERT ON users, auth_credentials, school_memberships, branch_memberships, school_role_assignments, role_assignment_scopes, role_assignment_history TO arclivo_migrator;
GRANT SELECT, UPDATE ON branch_memberships TO arclivo_migrator;
GRANT SELECT, INSERT, UPDATE ON authorization_versions TO arclivo_migrator;
CREATE POLICY company_invitation_create_identity ON users FOR INSERT TO arclivo_migrator
  WITH CHECK (normalized_email = current_setting('app.company_invitation_email', true));
CREATE POLICY company_invitation_create_credential ON auth_credentials FOR INSERT TO arclivo_migrator
  WITH CHECK (user_id = NULLIF(current_setting('app.company_invitation_user_id', true), '')::uuid);
CREATE POLICY company_invitation_create_school_membership ON school_memberships FOR INSERT TO arclivo_migrator
  WITH CHECK (
    user_id = NULLIF(current_setting('app.company_invitation_user_id', true), '')::uuid
    AND school_id = NULLIF(current_setting('app.company_invitation_school_id', true), '')::uuid
  );

CREATE POLICY company_invitation_branch_membership ON branch_memberships TO arclivo_migrator
  USING (user_id = NULLIF(current_setting('app.company_invitation_user_id', true), '')::uuid
    AND school_id = NULLIF(current_setting('app.company_invitation_school_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.company_invitation_user_id', true), '')::uuid
    AND school_id = NULLIF(current_setting('app.company_invitation_school_id', true), '')::uuid);

CREATE FUNCTION public.accept_company_school_invitation(p_token_hash text, p_signed_in_user uuid, p_password_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  invitation public.company_school_account_invitations%ROWTYPE;
  target_user uuid;
  target_status public."UserStatus";
  target_verified timestamptz;
  school_status public."SchoolStatus";
  target_membership uuid;
  member_type public."SchoolMembershipType";
  member_status public."SchoolMembershipStatus";
  target_role uuid;
  target_assignment uuid;
BEGIN
  PERFORM set_config('app.company_invitation_hash', p_token_hash, true);
  SELECT * INTO invitation FROM public.company_school_account_invitations WHERE token_hash = p_token_hash;
  IF NOT FOUND THEN RETURN 'UNAVAILABLE'; END IF;
  PERFORM set_config('app.current_platform_membership_id', invitation.issuer_id::text, true);
  PERFORM set_config('app.current_actor_id', invitation.issuer_user_id::text, true);
  IF NOT public.company_admin_database_context() THEN RETURN 'UNAVAILABLE'; END IF;
  PERFORM set_config('app.current_platform_school_id', invitation.school_id::text, true);
  PERFORM set_config('app.current_school_id', invitation.school_id::text, true);
  SELECT s.status INTO school_status FROM public.schools s WHERE s.id = invitation.school_id FOR UPDATE;
  IF school_status IS NULL OR school_status NOT IN ('DRAFT', 'PENDING', 'TRIAL', 'ACTIVE') THEN RETURN 'UNAVAILABLE'; END IF;
  SELECT * INTO invitation FROM public.company_school_account_invitations WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND OR invitation.accepted_at IS NOT NULL OR invitation.revoked_at IS NOT NULL
     OR invitation.expires_at <= clock_timestamp() THEN RETURN 'UNAVAILABLE'; END IF;
  SELECT id INTO target_role FROM public.roles WHERE key = invitation.role_key AND context = 'SCHOOL'
    AND school_id IS NULL AND is_system AND is_active AND archived_at IS NULL;
  IF target_role IS NULL OR (invitation.branch_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.branches WHERE id = invitation.branch_id AND school_id = invitation.school_id AND is_active
  )) THEN RETURN 'UNAVAILABLE'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('arclivo:school-invitation:' || invitation.email, 0));
  SELECT id, status, email_verified_at INTO target_user, target_status, target_verified FROM public.users
    WHERE normalized_email = invitation.email;
  IF target_user IS NOT NULL THEN
    IF p_signed_in_user IS DISTINCT FROM target_user OR target_status <> 'ACTIVE' OR target_verified IS NULL THEN
      RETURN 'SIGN_IN_REQUIRED';
    END IF;
  ELSE
    IF p_signed_in_user IS NOT NULL OR p_password_hash IS NULL OR p_password_hash NOT LIKE '$argon2id$%' THEN
      RETURN 'PROFILE_REQUIRED';
    END IF;
    PERFORM set_config('app.company_invitation_email', invitation.email, true);
    target_user := gen_random_uuid();
    PERFORM set_config('app.company_invitation_user_id', target_user::text, true);
    INSERT INTO public.users (id, display_name, email, normalized_email, email_verified_at, status, password_changed_at, updated_at)
    VALUES (target_user, invitation.display_name, invitation.email, invitation.email, CURRENT_TIMESTAMP, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    INSERT INTO public.auth_credentials (id, user_id, password_hash, updated_at)
    VALUES (gen_random_uuid(), target_user, p_password_hash, CURRENT_TIMESTAMP);
  END IF;

  SELECT id, membership_type, status INTO target_membership, member_type, member_status FROM public.school_memberships
    WHERE user_id = target_user AND school_id = invitation.school_id;
  IF target_membership IS NOT NULL THEN
    IF member_status <> 'ACTIVE' OR
      (invitation.role_key = 'SCHOOL_OWNER' AND member_type <> 'SCHOOL_OWNER') OR
      (invitation.role_key IN ('SCHOOL_ADMIN', 'BRANCH_ADMIN') AND member_type <> 'SCHOOL_EMPLOYEE') THEN
      RETURN 'MEMBERSHIP_REVIEW';
    END IF;
  ELSE
    PERFORM set_config('app.company_invitation_user_id', target_user::text, true);
    PERFORM set_config('app.company_invitation_school_id', invitation.school_id::text, true);
    target_membership := gen_random_uuid();
    INSERT INTO public.school_memberships (id, user_id, school_id, status, membership_type, invited_by_user_id, joined_at, updated_at)
    VALUES (target_membership, target_user, invitation.school_id, 'ACTIVE',
      (CASE WHEN invitation.role_key = 'SCHOOL_OWNER' THEN 'SCHOOL_OWNER' ELSE 'SCHOOL_EMPLOYEE' END)::public."SchoolMembershipType",
      invitation.issuer_user_id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
  END IF;

  IF invitation.branch_id IS NOT NULL THEN
    PERFORM set_config('app.company_invitation_user_id', target_user::text, true);
    PERFORM set_config('app.company_invitation_school_id', invitation.school_id::text, true);
    INSERT INTO public.branch_memberships (id, user_id, school_id, membership_id, branch_id, is_active, updated_at)
    VALUES (gen_random_uuid(), target_user, invitation.school_id, target_membership, invitation.branch_id, true, CURRENT_TIMESTAMP)
    ON CONFLICT (membership_id, branch_id) DO UPDATE SET is_active = true, updated_at = CURRENT_TIMESTAMP;
  END IF;

  SELECT id INTO target_assignment FROM public.school_role_assignments
    WHERE school_id = invitation.school_id AND membership_id = target_membership AND role_id = target_role
      AND branch_id IS NOT DISTINCT FROM invitation.branch_id AND status = 'ACTIVE' AND starts_at <= clock_timestamp() AND expires_at IS NULL;
  IF target_assignment IS NULL THEN
    target_assignment := gen_random_uuid();
    INSERT INTO public.school_role_assignments (id, school_id, membership_id, role_id, branch_id, assigned_by_platform_membership_id, reason, updated_at)
    VALUES (target_assignment, invitation.school_id, target_membership, target_role, invitation.branch_id, invitation.issuer_id, 'Accepted a school account invitation.', CURRENT_TIMESTAMP);
    INSERT INTO public.role_assignment_scopes (id, assignment_id, school_id, scope, branch_id)
    VALUES (gen_random_uuid(), target_assignment, invitation.school_id,
      (CASE WHEN invitation.branch_id IS NULL THEN 'SCHOOL' ELSE 'BRANCH' END)::public."AuthorizationScope", invitation.branch_id);
    INSERT INTO public.role_assignment_history (id, school_assignment_id, school_id, action, actor_platform_membership_id, reason, changes)
    VALUES (gen_random_uuid(), target_assignment, invitation.school_id, 'ASSIGNED', invitation.issuer_id,
      'Accepted a school account invitation.', jsonb_build_object('invitationId', invitation.id));
    INSERT INTO public.authorization_versions (id, context, scope_key, school_id, version, updated_at)
    VALUES (gen_random_uuid(), 'SCHOOL', 'school:' || invitation.school_id::text, invitation.school_id, 2, CURRENT_TIMESTAMP)
    ON CONFLICT (school_id) DO UPDATE SET version = authorization_versions.version + 1, updated_at = CURRENT_TIMESTAMP;
  END IF;
  UPDATE public.company_school_account_invitations SET accepted_at = CURRENT_TIMESTAMP WHERE id = invitation.id;
  RETURN 'ACCEPTED';
END;
$$;
ALTER FUNCTION public.accept_company_school_invitation(TEXT, UUID, TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.accept_company_school_invitation(TEXT, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_company_school_invitation(TEXT, UUID, TEXT) TO arclivo_auth;


ALTER TABLE role_assignment_history DROP CONSTRAINT role_assignment_history_context_check;
ALTER TABLE role_assignment_history ADD CONSTRAINT role_assignment_history_context_check CHECK (
  (school_assignment_id IS NOT NULL AND platform_assignment_id IS NULL AND school_id IS NOT NULL
    AND num_nonnulls(actor_school_membership_id, actor_platform_membership_id) = 1)
  OR
  (school_assignment_id IS NULL AND platform_assignment_id IS NOT NULL AND school_id IS NULL
    AND actor_school_membership_id IS NULL AND actor_platform_membership_id IS NOT NULL)
);

CREATE POLICY company_school_role_history_insert ON role_assignment_history FOR INSERT TO arclivo_app
  WITH CHECK (public.company_admin_database_context()
    AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
    AND actor_platform_membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid);


CREATE POLICY company_school_accepted_role_history_read ON role_assignment_history FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context()
    AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
    AND actor_platform_membership_id IS NOT NULL AND changes ? 'invitationId');

CREATE FUNCTION public.company_selected_school_audit(p_school_id uuid)
RETURNS TABLE (id text, action text, actor_id uuid, entity_type text, entity_id text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT a.id::text, a.action::text, a.actor_id, a.entity_type::text, a.entity_id::text, a.created_at
  FROM public.audit_logs a
  WHERE p_school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
    AND public.company_admin_database_context()
    AND ((a.school_id IS NULL AND a.metadata->>'schoolId' = p_school_id::text
        AND a.entity_type NOT IN ('School','BillingInvoice','BillingPayment','BillingRefund','SchoolSubscription','SupportTicket','Branch','Domain','SchoolApplicationRelease'))
      OR (a.school_id = p_school_id AND a.action IN ('school.provisioned', 'website.configured', 'website.published',
        'domain.created', 'domain.verified', 'branch.created', 'support.ticket.created', 'school_application.created')))
  ORDER BY a.created_at DESC, a.id DESC;
$$;
ALTER FUNCTION public.company_selected_school_audit(UUID) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_selected_school_audit(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_selected_school_audit(UUID) TO arclivo_app;


CREATE FUNCTION public.company_selected_school_branch(p_school_id uuid, p_branch_id text)
RETURNS TABLE (school_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT b.school_id FROM public.branches b
  WHERE p_school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
    AND public.company_admin_database_context() AND b.school_id = p_school_id
    AND b.id = CASE WHEN p_branch_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN p_branch_id::uuid END;
$$;
ALTER FUNCTION public.company_selected_school_branch(UUID, TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_selected_school_branch(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_selected_school_branch(UUID, TEXT) TO arclivo_app;


CREATE FUNCTION public.company_school_access_directory(p_administrators boolean, p_search text, p_limit integer, p_offset integer)
RETURNS TABLE (assignment_id uuid, school_id uuid, school text, code text, member_name text, role_key text, scope_label text, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT a.id, s.id, s.name::text, s.school_code::text, u.display_name::text, r.key::text,
    coalesce(b.name::text, 'School'), count(*) OVER ()
  FROM public.school_role_assignments a
  JOIN public.school_memberships m ON m.id = a.membership_id AND m.school_id = a.school_id
  JOIN public.roles r ON r.id = a.role_id
  JOIN public.schools s ON s.id = a.school_id
  JOIN public.users u ON u.id = m.user_id
  LEFT JOIN public.branches b ON b.id = a.branch_id AND b.school_id = a.school_id
  WHERE public.company_admin_database_context()
    AND CASE WHEN p_administrators THEN r.key IN ('SCHOOL_ADMIN', 'BRANCH_ADMIN') ELSE r.key = 'SCHOOL_OWNER' END
    AND r.context = 'SCHOOL' AND r.is_active AND r.archived_at IS NULL
    AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
    AND m.status = 'ACTIVE' AND u.status = 'ACTIVE'
    AND (p_search IS NULL OR position(lower(p_search) IN lower(concat_ws(' ', s.name, s.school_code, u.display_name, u.email))) > 0)
  ORDER BY s.name, u.display_name, a.id
  LIMIT LEAST(GREATEST(p_limit, 1), 100) OFFSET GREATEST(p_offset, 0);
$$;
ALTER FUNCTION public.company_school_access_directory(BOOLEAN, TEXT, INTEGER, INTEGER) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_access_directory(BOOLEAN, TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_access_directory(BOOLEAN, TEXT, INTEGER, INTEGER) TO arclivo_app;


CREATE FUNCTION public.company_school_overview_counts(p_month date, p_year date)
RETURNS TABLE (
  due integer, expired integer, missing_owner integer, direct integer, partner integer, registered_month integer,
  registered_year integer, follow_up integer, missing_site integer, missing_app integer, expiring_trials integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  WITH population AS (
    SELECT s.created_at,
      NOT EXISTS (
        SELECT 1 FROM public.school_role_assignments a JOIN public.roles r ON r.id = a.role_id
        JOIN public.school_memberships m ON m.id = a.membership_id AND m.school_id = a.school_id
        JOIN public.users u ON u.id = m.user_id
        WHERE a.school_id = s.id AND r.key = 'SCHOOL_OWNER' AND r.context = 'SCHOOL' AND r.is_active AND r.archived_at IS NULL
          AND m.membership_type = 'SCHOOL_OWNER' AND m.status = 'ACTIVE' AND u.status = 'ACTIVE' AND a.status = 'ACTIVE'
          AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      ) AS owner_missing,
      m.onboarding->'intake'->>'acquisition' AS acquisition, o.assigned_to_user_id IS NOT NULL AS has_partner,
      NULLIF(m.onboarding->>'followUp', '') <= to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS follow_up_due,
      w.id IS NULL AS site_missing, app.id IS NULL AS app_missing,
      selected.status, CASE WHEN selected.status = 'TRIALING' THEN selected.trial_ends_at ELSE selected.renewal_at END AS renewal,
      CASE WHEN selected.status = 'TRIALING' THEN selected.trial_ends_at ELSE selected.current_period_end END AS ends_at
    FROM public.schools s
    LEFT JOIN public.company_school_management m ON m.school_id = s.id
    LEFT JOIN public.sales_school_onboarding o ON o.school_id = s.id
    LEFT JOIN public.websites w ON w.school_id = s.id
    LEFT JOIN public.school_applications app ON app.school_id = s.id
    LEFT JOIN LATERAL (
      SELECT r.status, r.trial_ends_at, r.current_period_end, r.renewal_at FROM public.school_subscriptions r
      WHERE r.school_id = s.id
      ORDER BY CASE WHEN r.status IN ('TRIALING','ACTIVE','GRACE_PERIOD','PAST_DUE','PENDING_PAYMENT') THEN 0 ELSE 1 END,
        r.created_at DESC, r.id DESC LIMIT 1
    ) selected ON true
    WHERE public.company_admin_database_context() AND m.demo_expires_at IS NULL
  )
  SELECT count(*) FILTER (WHERE status IN ('ACTIVE','TRIALING','PAST_DUE','GRACE_PERIOD')
      AND renewal >= CURRENT_TIMESTAMP AND renewal < CURRENT_TIMESTAMP + interval '30 days')::int,
    count(*) FILTER (WHERE status = 'EXPIRED' OR status IN ('ACTIVE','TRIALING') AND ends_at <= CURRENT_TIMESTAMP)::int,
    count(*) FILTER (WHERE owner_missing)::int, count(*) FILTER (WHERE NOT has_partner AND acquisition = 'DIRECT')::int,
    count(*) FILTER (WHERE has_partner)::int,
    count(*) FILTER (WHERE created_at >= p_month::timestamp AT TIME ZONE 'UTC')::int,
    count(*) FILTER (WHERE created_at >= p_year::timestamp AT TIME ZONE 'UTC')::int,
    count(*) FILTER (WHERE follow_up_due)::int,
    count(*) FILTER (WHERE site_missing)::int, count(*) FILTER (WHERE app_missing)::int,
    count(*) FILTER (WHERE status = 'TRIALING' AND renewal > CURRENT_TIMESTAMP AND renewal < CURRENT_TIMESTAMP + interval '7 days')::int
  FROM population;
$$;
ALTER FUNCTION public.company_school_overview_counts(DATE, DATE) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_school_overview_counts(DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_school_overview_counts(DATE, DATE) TO arclivo_app;


CREATE TABLE company_school_emails (
  id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  actor_membership_id uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE RESTRICT,
  recipient varchar(254) NOT NULL,
  subject varchar(200) NOT NULL,
  template varchar(24) NOT NULL CHECK (template IN ('onboarding','trial','renewal','installation')),
  status varchar(32) NOT NULL CHECK (status IN ('SENDING','PROVIDER_ACCEPTED','PROVIDER_REJECTED','UNKNOWN')),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (school_id, id)
);
CREATE INDEX company_school_emails_history ON company_school_emails(school_id, created_at DESC);
ALTER TABLE company_school_emails ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON company_school_emails TO arclivo_app;
CREATE POLICY company_school_emails_admin ON company_school_emails TO arclivo_app
  USING (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid)
  WITH CHECK (public.company_admin_database_context()
    AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
    AND actor_membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid);


CREATE POLICY company_school_account_status_read ON users FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context() AND EXISTS (
    SELECT 1 FROM school_memberships sm JOIN school_role_assignments a ON a.membership_id = sm.id AND a.school_id = sm.school_id
    JOIN roles r ON r.id = a.role_id
    WHERE sm.user_id = users.id AND sm.school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
      AND r.context = 'SCHOOL' AND r.key IN ('SCHOOL_OWNER','SCHOOL_ADMIN','BRANCH_ADMIN')
  ));


GRANT UPDATE (status, updated_at, suspended_at) ON school_memberships TO arclivo_migrator;
CREATE POLICY company_school_management_member_update ON school_memberships FOR UPDATE TO arclivo_migrator
  USING (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid)
  WITH CHECK (public.company_admin_database_context() AND school_id = NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid);

CREATE FUNCTION public.company_change_school_account_access(p_school uuid, p_member uuid, p_restore boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE changed integer;
BEGIN
  IF p_school IS DISTINCT FROM NULLIF(current_setting('app.current_platform_school_id', true), '')::uuid
     OR NOT public.company_admin_database_context() THEN RETURN false; END IF;
  UPDATE public.school_memberships m
  SET status = (CASE WHEN p_restore THEN 'ACTIVE' ELSE 'SUSPENDED' END)::public."SchoolMembershipStatus",
      updated_at = CURRENT_TIMESTAMP, suspended_at = CASE WHEN NOT p_restore THEN CURRENT_TIMESTAMP END
  WHERE m.id = p_member AND m.school_id = p_school
    AND m.status = (CASE WHEN p_restore THEN 'SUSPENDED' ELSE 'ACTIVE' END)::public."SchoolMembershipStatus"
    AND EXISTS (
      SELECT 1 FROM public.school_role_assignments a JOIN public.roles r ON r.id = a.role_id
      JOIN public.users u ON u.id = m.user_id
      WHERE a.membership_id = m.id AND a.school_id = m.school_id AND a.status = 'ACTIVE'
        AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'SCHOOL' AND r.is_active AND r.archived_at IS NULL
        AND r.key IN ('SCHOOL_OWNER','SCHOOL_ADMIN','BRANCH_ADMIN')
        AND (NOT p_restore OR u.status = 'ACTIVE')
    );
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed = 1;
END;
$$;
ALTER FUNCTION public.company_change_school_account_access(UUID, UUID, BOOLEAN) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.company_change_school_account_access(UUID, UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_change_school_account_access(UUID, UUID, BOOLEAN) TO arclivo_app;
