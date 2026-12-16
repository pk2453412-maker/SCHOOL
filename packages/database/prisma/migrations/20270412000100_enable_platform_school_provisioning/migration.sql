-- The default Super Admin template already declares this permission. Mark the
-- now-implemented workflow available and materialize that existing template
-- grant for databases where the role catalog was seeded while it was planned.
UPDATE "permissions"
SET "status" = 'IMPLEMENTED', "updated_at" = CURRENT_TIMESTAMP
WHERE "key" = 'platform.schools.create'
  AND "status" = 'PLANNED';

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT
  gen_random_uuid(),
  role."id",
  permission."id",
  ARRAY['PLATFORM']::"AuthorizationScope"[]
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" = 'platform.schools.create'
WHERE role."key" = 'SUPER_ADMIN'
  AND role."context" = 'PLATFORM'
  AND role."school_id" IS NULL
  AND role."is_system"
  AND role."is_active"
  AND permission."status" = 'IMPLEMENTED'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP
WHERE "scope_key" = 'PLATFORM';
