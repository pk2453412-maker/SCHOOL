-- Run only on the synthetic schema-only QA database. The transaction always rolls back.
BEGIN;
DO $$ BEGIN
  IF current_database()<>'visitor_support_phase3_qa' THEN RAISE EXCEPTION 'Wrong database'; END IF;
END $$;
INSERT INTO public.visitor_support_tickets
(id,ticket_number,request_hash,department,email,message,language,status,consent_version,consent_at,created_at,updated_at)
SELECT gen_random_uuid(),'ARC-V-RETENTION-'||n,repeat(n::text,64),'GENERAL','test@example.org',
'Check retention','en',state,'visitor-v1',now()-interval '120 days',now()-interval '120 days',now()-age
FROM (VALUES (1,'CLOSED',interval '91 days'),(2,'CLOSED',interval '89 days'),
 (3,'IN_PROGRESS',interval '110 days'),(4,'RESOLVED',interval '110 days'),
 (5,'WAITING_FOR_VISITOR',interval '110 days')) AS rows(n,state,age);
INSERT INTO public.visitor_support_messages(id,ticket_id,body)
SELECT '11111111-2222-4111-8111-111111111111',id,'Old reply'
FROM public.visitor_support_tickets WHERE ticket_number='ARC-V-RETENTION-1';
INSERT INTO public.visitor_support_usage(dimension,subject,resets_at,used)
VALUES ('GET',repeat('a',64),CURRENT_TIMESTAMP-interval '1 day',1);
SET LOCAL ROLE arclivo_app;
DO $$ BEGIN
  IF public.visitor_maintenance(false)<>0 THEN RAISE EXCEPTION 'Unexpected purge'; END IF;
  PERFORM set_config('app.visitor_support_request',repeat('5',64),true);
  IF EXISTS (SELECT 1 FROM public.visitor_support_tickets) OR
     public.visitor_support_followup('ARC-V-RETENTION-5',0,'Expired reply')
  THEN RAISE EXCEPTION 'Expired receipt accepted'; END IF;
  IF public.visitor_maintenance(true)<>1 THEN RAISE EXCEPTION 'Incorrect cleanup count'; END IF;
  IF public.visitor_maintenance(true)<>0 THEN RAISE EXCEPTION 'Cleanup is not idempotent'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.visitor_support_tickets WHERE ticket_number LIKE 'ARC-V-RETENTION-%')<>4
   OR EXISTS (SELECT 1 FROM public.visitor_support_messages WHERE id='11111111-2222-4111-8111-111111111111')
   OR EXISTS (SELECT 1 FROM public.visitor_support_usage WHERE resets_at<=CURRENT_TIMESTAMP)
  THEN RAISE EXCEPTION 'Incorrect cleanup scope'; END IF;
END $$;
ROLLBACK;
