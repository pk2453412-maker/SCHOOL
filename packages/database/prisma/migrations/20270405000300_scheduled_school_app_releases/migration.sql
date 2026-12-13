ALTER TABLE school_application_releases
  ADD COLUMN scheduled_by_user_id UUID,
  ADD COLUMN scheduled_by_membership_id UUID,
  ADD COLUMN schedule_authorized_at TIMESTAMPTZ(3),
  ADD COLUMN schedule_two_factor_at TIMESTAMPTZ(3),
  ADD CONSTRAINT scheduled_release_actor_guard CHECK (
    status <> 'SCHEDULED' OR
    (scheduled_at IS NOT NULL AND scheduled_by_user_id IS NOT NULL AND scheduled_by_membership_id IS NOT NULL
      AND schedule_authorized_at IS NOT NULL AND schedule_two_factor_at IS NOT NULL)
  );
CREATE INDEX school_app_due_release_idx ON school_application_releases (scheduled_at, id) WHERE status = 'SCHEDULED';
CREATE POLICY release_scheduler_discovery ON school_application_releases FOR SELECT TO arclivo_app
  USING (status = 'SCHEDULED' AND scheduled_at <= now()
    AND current_setting('app.mobile_release_scheduler', true) = 'due');
