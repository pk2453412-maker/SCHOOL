CREATE TABLE platform_announcement_reads (
  membership_id uuid NOT NULL REFERENCES platform_memberships(id) ON DELETE CASCADE,
  announcement_id uuid NOT NULL REFERENCES platform_announcements(id) ON DELETE CASCADE,
  read_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (membership_id, announcement_id)
);
CREATE INDEX platform_announcement_reads_announcement_idx ON platform_announcement_reads(announcement_id);

ALTER TABLE platform_announcement_reads ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON platform_announcement_reads TO arclivo_app;
GRANT SELECT, INSERT ON platform_announcement_reads TO arclivo_migrator;

CREATE POLICY platform_announcement_reads_select ON platform_announcement_reads FOR SELECT TO arclivo_app
  USING (membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
    OR public.company_admin_database_context());
CREATE POLICY platform_announcement_reads_insert ON platform_announcement_reads FOR INSERT TO arclivo_app
  WITH CHECK (membership_id = NULLIF(current_setting('app.current_platform_membership_id', true), '')::uuid
    OR public.company_admin_database_context());
