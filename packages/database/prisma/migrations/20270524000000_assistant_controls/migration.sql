BEGIN;
-- Return only numeric daily caps. Public requests cannot read settings history,
-- actor identifiers, or other platform settings.
GRANT SELECT (key,value) ON public.platform_system_settings TO arclivo_migrator;
CREATE POLICY assistant_cap_lookup ON public.platform_system_settings FOR SELECT TO arclivo_migrator
 USING (key='support.assistant.daily');
CREATE FUNCTION public.assistant_daily_limits() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('tickets',value->'tickets','notices',value->'notices','preview',value->'preview')
 FROM public.platform_system_settings WHERE key='support.assistant.daily'
$$;
ALTER FUNCTION public.assistant_daily_limits() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.assistant_daily_limits() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assistant_daily_limits() TO arclivo_app;

-- Only counters are stored. There is no transcript, session or visitor identifier.
CREATE TABLE public.assistant_feedback_daily (
 day date NOT NULL,
 language varchar(8) NOT NULL CHECK(language IN ('en','hi','hinglish')),
 department varchar(24) NOT NULL CHECK(department IN ('SALES','BILLING','TECHNICAL','WEBSITE','PARTNERSHIPS','GENERAL')),
 outcome varchar(16) NOT NULL CHECK(outcome IN ('helpful','unresolved','unmatched')),
 total integer NOT NULL CHECK(total>0),
 PRIMARY KEY(day,language,department,outcome)
);
ALTER TABLE public.assistant_feedback_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_feedback_daily FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_feedback_daily FROM PUBLIC,arclivo_app;
GRANT SELECT ON public.assistant_feedback_daily TO arclivo_app;
GRANT SELECT,INSERT,UPDATE ON public.assistant_feedback_daily TO arclivo_migrator;
CREATE POLICY assistant_feedback_report ON public.assistant_feedback_daily FOR SELECT TO arclivo_app
 USING ((SELECT public.visitor_support_operator()));
CREATE POLICY assistant_feedback_counter ON public.assistant_feedback_daily TO arclivo_migrator USING (true) WITH CHECK (true);
CREATE FUNCTION public.assistant_vote(lang text, dept text, result text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO public.assistant_feedback_daily AS f(day,language,department,outcome,total)
 VALUES ((statement_timestamp() AT TIME ZONE 'UTC')::date,lang,dept,result,1)
 ON CONFLICT (day,language,department,outcome) DO UPDATE SET total=f.total+1
$$;
ALTER FUNCTION public.assistant_vote(text,text,text) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.assistant_vote(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assistant_vote(text,text,text) TO arclivo_app;
COMMIT;
