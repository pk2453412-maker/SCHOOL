BEGIN;

CREATE TABLE public.visitor_support_tickets (
  id uuid PRIMARY KEY,
  ticket_number varchar(32) NOT NULL UNIQUE,
  request_hash varchar(64) NOT NULL UNIQUE CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  department varchar(24) NOT NULL CHECK (department IN ('SALES','BILLING','TECHNICAL','WEBSITE','PARTNERSHIPS','GENERAL')),
  email varchar(254) NOT NULL,
  message varchar(1500) NOT NULL CHECK (length(btrim(message)) >= 10),
  language varchar(8) NOT NULL CHECK (language IN ('en','hi','hinglish')),
  status varchar(24) NOT NULL DEFAULT 'NEW',
  consent_version varchar(24) NOT NULL,
  consent_at timestamptz(3) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX visitor_support_tickets_department_status_created_at_idx
  ON public.visitor_support_tickets (department, status, created_at DESC);
CREATE INDEX visitor_support_tickets_created_at_idx
  ON public.visitor_support_tickets (created_at DESC);

ALTER TABLE public.visitor_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_support_tickets FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.visitor_support_tickets FROM PUBLIC, arclivo_app;
GRANT INSERT, SELECT ON public.visitor_support_tickets TO arclivo_app;

-- The public transaction can see only its own submission, even on a replay.
CREATE POLICY visitor_support_create ON public.visitor_support_tickets FOR INSERT TO arclivo_app
  WITH CHECK (
    request_hash = current_setting('app.visitor_support_request', true)
    AND NULLIF(current_setting('app.current_school_id', true), '') IS NULL
    AND status = 'NEW' AND consent_version = 'visitor-v1'
  );
CREATE POLICY visitor_support_receipt ON public.visitor_support_tickets FOR SELECT TO arclivo_app
  USING (
    request_hash = current_setting('app.visitor_support_request', true)
    AND NULLIF(current_setting('app.current_school_id', true), '') IS NULL
  );

-- As in the platform support inbox, the application also checks platform.support.view.
CREATE POLICY visitor_support_inbox ON public.visitor_support_tickets FOR SELECT TO arclivo_app
  USING (
    NULLIF(current_setting('app.current_school_id', true), '') IS NULL
    AND EXISTS (
      SELECT 1 FROM public.platform_memberships m
      WHERE m.id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
        AND m.user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
        AND m.status = 'ACTIVE'
    )
  );

COMMIT;
