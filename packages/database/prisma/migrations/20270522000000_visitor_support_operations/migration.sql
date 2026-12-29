BEGIN;
ALTER TABLE public.visitor_support_tickets
  ADD COLUMN assigned_membership_id uuid REFERENCES public.platform_memberships(id) ON DELETE RESTRICT,
  ADD COLUMN lead_id uuid UNIQUE REFERENCES public.sales_leads(id) ON DELETE RESTRICT,
  ADD COLUMN sales_contact jsonb,
  ADD COLUMN sales_consent_at timestamptz(3),
  ADD COLUMN updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN revision integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT visitor_status CHECK (status IN ('NEW','IN_PROGRESS','WAITING_FOR_VISITOR','RESOLVED','CLOSED')),
  ADD CONSTRAINT visitor_consent CHECK (
    (sales_contact IS NULL AND sales_consent_at IS NULL AND lead_id IS NULL)
    OR (department IN ('SALES','PARTNERSHIPS') AND sales_contact IS NOT NULL AND sales_consent_at IS NOT NULL)
  );
CREATE INDEX visitor_support_tickets_assigned_membership_id_status_idx
  ON public.visitor_support_tickets(assigned_membership_id,status);
CREATE INDEX visitor_support_tickets_updated_at_idx ON public.visitor_support_tickets(updated_at DESC);

CREATE TABLE public.visitor_support_messages (
  id uuid PRIMARY KEY,
  ticket_id uuid NOT NULL REFERENCES public.visitor_support_tickets(id) ON DELETE CASCADE,
  author_membership_id uuid REFERENCES public.platform_memberships(id) ON DELETE RESTRICT,
  body varchar(1500) NOT NULL CHECK(length(btrim(body)) >= 2),
  delivery varchar(16) NOT NULL DEFAULT 'IN_APP' CHECK(delivery IN ('IN_APP','SENDING','ACCEPTED','FAILED','UNKNOWN')),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX visitor_support_messages_ticket_id_created_at_idx
  ON public.visitor_support_messages(ticket_id,created_at);
ALTER TABLE public.visitor_support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_support_messages FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.visitor_support_messages FROM PUBLIC, arclivo_app;
GRANT SELECT,INSERT,UPDATE(delivery) ON public.visitor_support_messages TO arclivo_app;
GRANT UPDATE(assigned_membership_id,lead_id,updated_at,status,revision) ON public.visitor_support_tickets TO arclivo_app;

CREATE FUNCTION public.visitor_support_operator() RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $$
  SELECT NULLIF(current_setting('app.current_school_id',true),'') IS NULL AND EXISTS (
    SELECT 1 FROM public.platform_memberships m
    WHERE m.id = NULLIF(current_setting('app.current_platform_membership_id',true),'')::uuid
      AND m.user_id = NULLIF(current_setting('app.current_actor_id',true),'')::uuid
      AND m.status = 'ACTIVE' AND m.type::text IN ('SUPER_ADMIN','PLATFORM_ADMIN','SUPPORT_EXECUTIVE')
  )
$$;
REVOKE ALL ON FUNCTION public.visitor_support_operator() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visitor_support_operator() TO arclivo_app;
ALTER POLICY visitor_support_inbox ON public.visitor_support_tickets USING ((SELECT public.visitor_support_operator()));
ALTER POLICY visitor_support_create ON public.visitor_support_tickets WITH CHECK (
  request_hash = current_setting('app.visitor_support_request', true)
  AND NULLIF(current_setting('app.current_school_id',true),'') IS NULL
  AND status='NEW' AND revision=0 AND assigned_membership_id IS NULL AND lead_id IS NULL AND consent_version='visitor-v1'
);
ALTER POLICY visitor_support_receipt ON public.visitor_support_tickets USING (
  request_hash = current_setting('app.visitor_support_request',true)
  AND NULLIF(current_setting('app.current_school_id',true),'') IS NULL
  AND created_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'
);
CREATE POLICY visitor_support_management ON public.visitor_support_tickets FOR UPDATE TO arclivo_app
  USING ((SELECT public.visitor_support_operator())) WITH CHECK ((SELECT public.visitor_support_operator()));
CREATE POLICY visitor_message_read ON public.visitor_support_messages FOR SELECT TO arclivo_app
  USING (EXISTS (SELECT 1 FROM public.visitor_support_tickets t WHERE t.id=ticket_id));
CREATE POLICY visitor_agent_reply ON public.visitor_support_messages FOR INSERT TO arclivo_app
  WITH CHECK ((SELECT public.visitor_support_operator())
    AND author_membership_id = NULLIF(current_setting('app.current_platform_membership_id',true),'')::uuid);
CREATE POLICY visitor_message_delivery ON public.visitor_support_messages FOR UPDATE TO arclivo_app
  USING ((SELECT public.visitor_support_operator()) AND author_membership_id IS NOT NULL);

-- Only the holder of the latest receipt can answer a pending reply.
GRANT SELECT, UPDATE(status,revision,updated_at) ON public.visitor_support_tickets TO arclivo_migrator;
GRANT INSERT ON public.visitor_support_messages TO arclivo_migrator;
CREATE POLICY visitor_followup_context ON public.visitor_support_tickets TO arclivo_migrator
  USING (request_hash=current_setting('app.visitor_support_request',true)
    AND NULLIF(current_setting('app.current_school_id',true),'') IS NULL
    AND created_at > CURRENT_TIMESTAMP - INTERVAL '24 hours');
CREATE POLICY visitor_followup_insert ON public.visitor_support_messages FOR INSERT TO arclivo_migrator
  WITH CHECK (author_membership_id IS NULL AND delivery='IN_APP'
    AND EXISTS (SELECT 1 FROM public.visitor_support_tickets t WHERE t.id=ticket_id));
CREATE FUNCTION public.visitor_support_followup(ref text, expected integer, message text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target uuid;
BEGIN
  UPDATE public.visitor_support_tickets SET status='IN_PROGRESS',revision=revision+1,updated_at=clock_timestamp()
  WHERE ticket_number=ref AND request_hash=current_setting('app.visitor_support_request',true)
    AND revision=expected AND status='WAITING_FOR_VISITOR'
    AND created_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'
    AND NULLIF(current_setting('app.current_school_id',true),'') IS NULL
  RETURNING id INTO target;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.visitor_support_messages(id,ticket_id,body) VALUES(gen_random_uuid(),target,message);
  RETURN true;
END;
$$;
ALTER FUNCTION public.visitor_support_followup(text,integer,text) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.visitor_support_followup(text,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visitor_support_followup(text,integer,text) TO arclivo_app;
COMMIT;
