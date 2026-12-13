ALTER TABLE application_rollouts ADD COLUMN batch_id UUID;
CREATE UNIQUE INDEX school_app_rollout_batch_school ON application_rollouts (batch_id, application_id);
ALTER TABLE application_rollout_targets ADD COLUMN android_build_id UUID;
ALTER TABLE application_rollout_targets ADD CONSTRAINT rollout_target_build_school
  FOREIGN KEY (android_build_id, school_id) REFERENCES android_builds (id, school_id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX rollout_target_build_unique ON application_rollout_targets (android_build_id);
CREATE POLICY rollout_dispatch_jobs ON application_build_jobs FOR SELECT TO arclivo_app
  USING (status = 'QUEUED' AND queue_name = 'arclivo-mobile-app-builds'
    AND current_setting('app.mobile_rollout_dispatcher', true) = 'queued');
CREATE POLICY rollout_dispatch_targets ON application_rollout_targets FOR SELECT TO arclivo_app
  USING (android_build_id IS NOT NULL AND current_setting('app.mobile_rollout_dispatcher', true) = 'queued');

INSERT INTO permissions (id,key,display_name,description,module,action,allowed_scopes,contexts,risk,delegable,status,created_at,updated_at)
VALUES (gen_random_uuid(),'platform.mobile.bulk_update','Prepare school app rollouts','Prepare school app rollouts','platform.mobile',
  'bulk_update',ARRAY['PLATFORM'::"AuthorizationScope"],ARRAY['PLATFORM'::"RoleContext"],'HIGH',false,'IMPLEMENTED',now(),now())
ON CONFLICT (key) DO NOTHING;
INSERT INTO role_permissions (id,role_id,permission_id,allowed_scopes,created_at)
SELECT gen_random_uuid(),r.id,p.id,ARRAY['PLATFORM'::"AuthorizationScope"],now()
FROM roles r CROSS JOIN permissions p WHERE r.key='SUPER_ADMIN' AND p.key='platform.mobile.bulk_update'
ON CONFLICT (role_id,permission_id) DO NOTHING;
