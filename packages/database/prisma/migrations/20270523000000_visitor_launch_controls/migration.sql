BEGIN;
CREATE TABLE public.visitor_support_usage (
  dimension varchar(16) NOT NULL,
  subject varchar(64) NOT NULL,
  resets_at timestamptz(3) NOT NULL,
  used integer NOT NULL CHECK (used > 0),
  PRIMARY KEY (dimension, subject, resets_at),
  CHECK (
    (dimension IN ('tickets','notices','preview') AND subject = '')
    OR (dimension IN ('POST','GET','PATCH','sender','recipient') AND subject ~ '^[a-f0-9]{64}$')
  )
);
CREATE INDEX visitor_support_usage_resets_at_idx ON public.visitor_support_usage(resets_at);
ALTER TABLE public.visitor_support_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_support_usage FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.visitor_support_usage FROM PUBLIC, arclivo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visitor_support_usage TO arclivo_migrator;
CREATE POLICY visitor_usage_internal ON public.visitor_support_usage TO arclivo_migrator
  USING (true) WITH CHECK (true);
GRANT SELECT ON public.visitor_support_usage TO arclivo_app;
CREATE POLICY visitor_usage_reporting ON public.visitor_support_usage FOR SELECT TO arclivo_app
  USING (subject='' AND (SELECT public.visitor_support_operator()));

-- A single upsert serializes each fixed window across web processes.
-- The caller can include the reservation in the ticket/reply transaction.
CREATE FUNCTION public.visitor_reserve(kind text, fingerprint text, maximum integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  span integer := CASE WHEN kind IN ('tickets','notices','preview') THEN 86400
                       WHEN kind IN ('sender','recipient') THEN 3600 ELSE 60 END;
  boundary timestamptz := to_timestamp((floor(extract(epoch FROM statement_timestamp()) / span)+1)*span);
BEGIN
  IF maximum IS NULL OR maximum NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Invalid visitor limit'; END IF;
  IF maximum > 0 THEN
    INSERT INTO public.visitor_support_usage AS u (dimension,subject,resets_at,used)
    VALUES (kind,fingerprint,boundary,1)
    ON CONFLICT (dimension,subject,resets_at)
    DO UPDATE SET used=u.used+1 WHERE u.used<maximum;
    IF FOUND THEN RETURN 0; END IF;
  END IF;
  RETURN greatest(1,ceil(extract(epoch FROM boundary-statement_timestamp()))::integer);
END;
$$;
ALTER FUNCTION public.visitor_reserve(text,text,integer) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.visitor_reserve(text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visitor_reserve(text,text,integer) TO arclivo_app;

-- Only closed conversations can expire. A concurrent reopen excludes the row.
GRANT DELETE ON public.visitor_support_tickets TO arclivo_migrator;
CREATE POLICY visitor_retention_read ON public.visitor_support_tickets FOR SELECT TO arclivo_migrator
  USING (status='CLOSED' AND updated_at < CURRENT_TIMESTAMP - INTERVAL '90 days');
CREATE POLICY visitor_retention_delete ON public.visitor_support_tickets FOR DELETE TO arclivo_migrator
  USING (status='CLOSED' AND updated_at < CURRENT_TIMESTAMP - INTERVAL '90 days');
CREATE FUNCTION public.visitor_maintenance(purge_closed boolean)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE removed integer := 0;
BEGIN
  DELETE FROM public.visitor_support_usage WHERE resets_at<=CURRENT_TIMESTAMP;
  IF purge_closed THEN
    DELETE FROM public.visitor_support_tickets
    WHERE status='CLOSED' AND updated_at<CURRENT_TIMESTAMP-INTERVAL '90 days'
      AND id IN (SELECT id FROM public.visitor_support_tickets
        WHERE status='CLOSED' AND updated_at<CURRENT_TIMESTAMP-INTERVAL '90 days'
        ORDER BY updated_at LIMIT 500);
    GET DIAGNOSTICS removed = ROW_COUNT;
  END IF;
  RETURN removed;
END;
$$;
ALTER FUNCTION public.visitor_maintenance(boolean) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.visitor_maintenance(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visitor_maintenance(boolean) TO arclivo_app;
COMMIT;
