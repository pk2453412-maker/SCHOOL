CREATE TABLE sales_partner_support_tickets (
  id uuid PRIMARY KEY,
  ticket_number varchar(40) NOT NULL UNIQUE,
  partner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category varchar(32) NOT NULL CHECK (category IN ('ACCOUNT','TECHNICAL','SALES','PAYMENT')),
  subject varchar(180) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','WAITING_FOR_PARTNER','WAITING_FOR_ADMIN','RESOLVED','CLOSED')),
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX sales_partner_support_tickets_partner_idx ON sales_partner_support_tickets(partner_user_id, status, updated_at DESC);
CREATE INDEX sales_partner_support_tickets_admin_idx ON sales_partner_support_tickets(status, updated_at DESC);

CREATE TABLE sales_partner_support_messages (
  id uuid PRIMARY KEY,
  ticket_id uuid NOT NULL REFERENCES sales_partner_support_tickets(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body varchar(4000) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX sales_partner_support_messages_ticket_idx ON sales_partner_support_messages(ticket_id, created_at, id);

ALTER TABLE sales_partner_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_partner_support_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON sales_partner_support_tickets TO arclivo_app;
GRANT SELECT, INSERT ON sales_partner_support_messages TO arclivo_app;
GRANT SELECT, INSERT, UPDATE ON sales_partner_support_tickets TO arclivo_migrator;
GRANT SELECT, INSERT ON sales_partner_support_messages TO arclivo_migrator;

CREATE POLICY partner_support_ticket_read ON sales_partner_support_tickets FOR SELECT TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_support_ticket_create ON sales_partner_support_tickets FOR INSERT TO arclivo_app
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());
CREATE POLICY partner_support_ticket_update ON sales_partner_support_tickets FOR UPDATE TO arclivo_app
  USING (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context())
  WITH CHECK (partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context());

CREATE POLICY partner_support_message_read ON sales_partner_support_messages FOR SELECT TO arclivo_app
  USING (public.company_admin_database_context() OR EXISTS (
    SELECT 1 FROM sales_partner_support_tickets t WHERE t.id = sales_partner_support_messages.ticket_id
      AND t.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid
  ));
CREATE POLICY partner_support_message_create ON sales_partner_support_messages FOR INSERT TO arclivo_app
  WITH CHECK (author_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid AND EXISTS (
    SELECT 1 FROM sales_partner_support_tickets t WHERE t.id = sales_partner_support_messages.ticket_id
      AND (t.partner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid OR public.company_admin_database_context())
  ));
