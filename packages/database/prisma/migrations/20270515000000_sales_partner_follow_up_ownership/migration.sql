BEGIN;
-- Forced RLS also applies to the migration login. Only the migration transaction
-- can see these temporary policies. An error rolls them back with the backfill.
CREATE POLICY partner_backfill_leads ON sales_leads FOR SELECT TO arclivo_migrator USING (true);
CREATE POLICY partner_backfill_tasks ON sales_follow_up_tasks FOR SELECT TO arclivo_migrator USING (status = 'PENDING');
CREATE POLICY partner_backfill_update ON sales_follow_up_tasks FOR UPDATE TO arclivo_migrator
  USING (status = 'PENDING') WITH CHECK (status = 'PENDING');

-- Align existing open tasks with the current lead owner. Retain historical ownership on closed tasks.
UPDATE sales_follow_up_tasks AS t
SET assigned_to_user_id = l.assigned_to_user_id, updated_at = CURRENT_TIMESTAMP
FROM sales_leads AS l
WHERE t.lead_id = l.id AND t.status = 'PENDING'
  AND l.assigned_to_user_id IS NOT NULL
  AND t.assigned_to_user_id IS DISTINCT FROM l.assigned_to_user_id;

CREATE INDEX IF NOT EXISTS sales_tasks_partner_calendar_idx
  ON sales_follow_up_tasks(assigned_to_user_id, status, due_at, id);

DROP POLICY partner_backfill_update ON sales_follow_up_tasks;
DROP POLICY partner_backfill_tasks ON sales_follow_up_tasks;
DROP POLICY partner_backfill_leads ON sales_leads;
COMMIT;
