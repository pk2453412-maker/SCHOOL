BEGIN;
CREATE TABLE public.assistant_activity (
 id uuid PRIMARY KEY,
 conversation varchar(64) NOT NULL,
 audience varchar(8) NOT NULL CHECK (audience IN ('visitor','owner','admin')),
 school_id uuid,
 evidence varchar(8) NOT NULL CHECK (evidence IN ('client','server')),
 kind varchar(24) NOT NULL,
 outcome varchar(32) NOT NULL,
 source varchar(16) NOT NULL,
 topic varchar(80) NOT NULL DEFAULT '',
 turn varchar(48) NOT NULL DEFAULT '',
 role_guide varchar(80) NOT NULL DEFAULT '',
 language varchar(8) NOT NULL DEFAULT '',
 duration integer NOT NULL DEFAULT 0 CHECK (duration BETWEEN 0 AND 120000),
 question text NOT NULL DEFAULT '' CHECK (length(question)<=2400),
 answer text NOT NULL DEFAULT '' CHECK (length(answer)<=2400),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX assistant_activity_time_idx ON public.assistant_activity(created_at DESC);
CREATE INDEX assistant_activity_conversation_idx ON public.assistant_activity(conversation,created_at);
CREATE INDEX assistant_activity_school_idx ON public.assistant_activity(school_id,created_at DESC);
ALTER TABLE public.assistant_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_activity FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_activity FROM PUBLIC,arclivo_app;
GRANT SELECT ON public.assistant_activity TO arclivo_app;
GRANT SELECT,INSERT,DELETE ON public.assistant_activity TO arclivo_migrator;
CREATE POLICY assistant_activity_internal ON public.assistant_activity TO arclivo_migrator USING(true) WITH CHECK(true);
CREATE POLICY assistant_activity_read ON public.assistant_activity FOR SELECT TO arclivo_app USING ((SELECT public.visitor_support_operator()));
CREATE FUNCTION public.assistant_record(event jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO public.assistant_activity(id,conversation,audience,school_id,evidence,kind,outcome,source,topic,turn,role_guide,language,duration,question,answer)
 VALUES ((event->>'id')::uuid,event->>'conversation',event->>'audience',nullif(event->>'school','')::uuid,
 event->>'evidence',event->>'kind',event->>'outcome',event->>'source',coalesce(event->>'topic',''),
 coalesce(event->>'turn',''),coalesce(event->>'role',''),coalesce(event->>'language',''),
 coalesce((event->>'duration')::int,0),coalesce(event->>'question',''),coalesce(event->>'answer',''))
 ON CONFLICT(id) DO NOTHING;
 DELETE FROM public.assistant_activity WHERE id IN (
 SELECT id FROM public.assistant_activity WHERE created_at<now()-interval '30 days' ORDER BY created_at LIMIT 500);
END;
$$;
ALTER FUNCTION public.assistant_record(jsonb) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.assistant_record(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assistant_record(jsonb) TO arclivo_app;
COMMIT;
