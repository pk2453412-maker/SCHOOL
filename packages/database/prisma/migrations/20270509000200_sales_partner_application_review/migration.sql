-- Return an explicit public application outcome so duplicate submissions cannot receive unusable tracking codes.
DROP FUNCTION public.submit_partner_application(TEXT, TEXT, TEXT, JSONB, TEXT);

CREATE FUNCTION public.submit_partner_application(p_email text, p_name text, p_phone text, p_details jsonb, p_hash text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  created_application_id uuid;
BEGIN
  IF length(trim(p_name)) NOT BETWEEN 2 AND 160 OR length(p_email) > 254
     OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     OR p_phone !~ '^[+][0-9]{8,15}$' OR p_hash !~ '^[0-9a-f]{64}$'
     OR pg_column_size(p_details) > 5000 THEN
    RETURN 'INVALID';
  END IF;
  INSERT INTO public.sales_partner_applications(email, name, phone, details, tracking_hash)
  VALUES (lower(trim(p_email)), trim(p_name), p_phone, p_details, p_hash)
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO created_application_id;
  IF created_application_id IS NULL THEN RETURN 'DUPLICATE'; END IF;
  RETURN 'CREATED';
END;
$$;
ALTER FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_partner_application(TEXT,TEXT,TEXT,JSONB,TEXT) TO arclivo_app;
