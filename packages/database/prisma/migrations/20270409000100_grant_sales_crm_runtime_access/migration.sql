-- Allow the application runtime role to access sales CRM tables.
-- Row-level security policies continue to scope access to authenticated platform transactions.
GRANT SELECT, INSERT, UPDATE ON "sales_leads" TO arclivo_app;
GRANT SELECT, INSERT ON "sales_lead_activities", "sales_follow_up_tasks", "lead_consent_records" TO arclivo_app;
