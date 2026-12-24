-- Fixed-purpose, idempotent processors for scheduled support operations.
-- These functions expose no caller-controlled tenant or record identifiers.
CREATE OR REPLACE FUNCTION public.evaluate_due_support_slas(p_as_of timestamptz DEFAULT CURRENT_TIMESTAMP)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE updated_count integer;
BEGIN
  UPDATE public.support_ticket_slas sla
  SET first_response_breached = sla.first_response_breached OR
        (sla.first_response_at IS NULL AND sla.first_response_due < p_as_of),
      resolution_breached = sla.resolution_breached OR
        (sla.resolution_at IS NULL AND sla.resolution_due < p_as_of),
      updated_at = p_as_of
  FROM public.support_tickets ticket
  WHERE ticket.id = sla.ticket_id
    AND ticket.school_id = sla.school_id
    AND ticket.status NOT IN ('RESOLVED', 'CLOSED', 'CANCELLED')
    AND ((sla.first_response_at IS NULL AND sla.first_response_due < p_as_of AND NOT sla.first_response_breached)
      OR (sla.resolution_at IS NULL AND sla.resolution_due < p_as_of AND NOT sla.resolution_breached));
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;
ALTER FUNCTION public.evaluate_due_support_slas(timestamptz) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.evaluate_due_support_slas(timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.evaluate_due_support_slas(timestamptz) TO arclivo_app;

CREATE OR REPLACE FUNCTION public.publish_due_platform_announcements(p_as_of timestamptz DEFAULT CURRENT_TIMESTAMP)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE published_count integer;
BEGIN
  UPDATE public.platform_announcements
  SET status = CASE WHEN expires_at IS NOT NULL AND expires_at <= p_as_of THEN 'EXPIRED'::public."AnnouncementStatus"
                    ELSE 'PUBLISHED'::public."AnnouncementStatus" END,
      published_at = CASE WHEN expires_at IS NOT NULL AND expires_at <= p_as_of THEN published_at ELSE p_as_of END,
      updated_at = p_as_of
  WHERE status = 'SCHEDULED'::public."AnnouncementStatus"
    AND publish_at IS NOT NULL AND publish_at <= p_as_of;
  GET DIAGNOSTICS published_count = ROW_COUNT;
  RETURN published_count;
END;
$$;
ALTER FUNCTION public.publish_due_platform_announcements(timestamptz) OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.publish_due_platform_announcements(timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_due_platform_announcements(timestamptz) TO arclivo_app;
