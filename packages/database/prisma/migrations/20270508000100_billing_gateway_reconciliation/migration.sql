CREATE FUNCTION public.billing_webhook_school_for_order(target_order_id text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  target_school_id uuid;
BEGIN
  IF NULLIF(current_setting('app.webhook_provider', true), '') IS DISTINCT FROM 'razorpay'
     OR target_order_id !~ '^order_[A-Za-z0-9]+$' THEN
    RETURN NULL;
  END IF;
  SELECT pa.school_id
    INTO target_school_id
    FROM public.payment_attempts pa
    JOIN public.billing_payments p
      ON p.id = pa.payment_id AND p.school_id = pa.school_id
   WHERE pa.provider_order_id = target_order_id
     AND p.provider = 'RAZORPAY'
   ORDER BY pa.created_at DESC
   LIMIT 1;
  RETURN target_school_id;
END;
$$;
REVOKE ALL ON FUNCTION public.billing_webhook_school_for_order(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.billing_webhook_school_for_order(text) TO arclivo_app;

CREATE FUNCTION public.mark_razorpay_webhook_event_processed(target_event_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NULLIF(current_setting('app.webhook_provider', true), '') IS DISTINCT FROM 'razorpay'
     OR target_event_id IS NULL OR length(target_event_id) > 128 THEN
    RAISE EXCEPTION 'Verified Razorpay webhook context is required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.payment_webhook_events
     SET processed_at = COALESCE(processed_at, CURRENT_TIMESTAMP),
         failed_at = NULL,
         error_code = NULL,
         attempt_count = attempt_count + 1
   WHERE provider = 'razorpay' AND provider_event_id = target_event_id;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_razorpay_webhook_event_processed(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_razorpay_webhook_event_processed(text) TO arclivo_app;
