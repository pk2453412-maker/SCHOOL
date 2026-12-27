BEGIN;

INSERT INTO permissions (
  id, key, display_name, description, module, action, allowed_scopes, contexts, risk, delegable, status, created_at, updated_at
) VALUES (
  gen_random_uuid(), 'platform.finance.manage', 'Manage company finance',
  'Post and reconcile internal company financial records.', 'platform.finance', 'manage',
  ARRAY['PLATFORM'::"AuthorizationScope"], ARRAY['PLATFORM'::"RoleContext"], 'HIGH', false, 'IMPLEMENTED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
) ON CONFLICT (key) DO NOTHING;

INSERT INTO role_permissions (id, role_id, permission_id, allowed_scopes, created_at)
SELECT gen_random_uuid(), r.id, p.id, ARRAY['PLATFORM'::"AuthorizationScope"], CURRENT_TIMESTAMP
  FROM roles r CROSS JOIN permissions p
 WHERE r.key = 'SUPER_ADMIN' AND r.context = 'PLATFORM' AND r.school_id IS NULL AND r.is_system
   AND p.key = 'platform.finance.manage'
ON CONFLICT (role_id, permission_id) DO NOTHING;

UPDATE authorization_versions SET version = version + 1 WHERE scope_key = 'PLATFORM';

COMMIT;
