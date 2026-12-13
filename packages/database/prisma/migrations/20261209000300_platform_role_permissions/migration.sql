UPDATE "permissions"
SET
  "status" = 'IMPLEMENTED',
  "risk" = CASE WHEN "key" = 'platform.roles.view' THEN 'LOW'::"PermissionRisk" ELSE 'CRITICAL'::"PermissionRisk" END,
  "delegable" = ("key" = 'platform.roles.view'),
  "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'platform.roles.view',
  'platform.roles.manage',
  'platform.roles.assign'
)
  AND "contexts" @> ARRAY['PLATFORM'::"RoleContext"];

UPDATE "permissions"
SET
  "status" = 'IMPLEMENTED',
  "risk" = CASE
    WHEN "key" = 'platform.support.grant_access' THEN 'HIGH'::"PermissionRisk"
    ELSE 'CRITICAL'::"PermissionRisk"
  END,
  "delegable" = false,
  "updated_at" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'platform.support.grant_access',
  'platform.support.approve_access',
  'platform.support.revoke_access'
)
  AND "contexts" @> ARRAY['PLATFORM'::"RoleContext"];

INSERT INTO "role_permissions" (
  "id", "role_id", "permission_id", "allowed_scopes", "created_at"
)
SELECT
  gen_random_uuid(),
  role."id",
  permission."id",
  ARRAY['PLATFORM'::"AuthorizationScope"],
  CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" = 'platform.roles.view'
WHERE role."context" = 'PLATFORM'
  AND role."school_id" IS NULL
  AND role."key" IN ('SUPER_ADMIN', 'PLATFORM_ADMIN')
  AND permission."status" = 'IMPLEMENTED'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" (
  "id", "role_id", "permission_id", "allowed_scopes", "created_at"
)
SELECT
  gen_random_uuid(),
  role."id",
  permission."id",
  ARRAY['PLATFORM'::"AuthorizationScope"],
  CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" = 'platform.support.grant_access'
WHERE role."context" = 'PLATFORM'
  AND role."school_id" IS NULL
  AND role."key" IN ('SUPER_ADMIN', 'SUPPORT_EXECUTIVE')
  AND permission."status" = 'IMPLEMENTED'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" (
  "id", "role_id", "permission_id", "allowed_scopes", "created_at"
)
SELECT
  gen_random_uuid(),
  role."id",
  permission."id",
  ARRAY['PLATFORM'::"AuthorizationScope"],
  CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" IN (
  'platform.support.approve_access',
  'platform.support.revoke_access'
)
WHERE role."context" = 'PLATFORM'
  AND role."school_id" IS NULL
  AND role."key" = 'SUPER_ADMIN'
  AND permission."status" = 'IMPLEMENTED'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" (
  "id", "role_id", "permission_id", "allowed_scopes", "created_at"
)
SELECT
  gen_random_uuid(),
  role."id",
  permission."id",
  ARRAY['PLATFORM'::"AuthorizationScope"],
  CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission ON permission."key" IN (
  'platform.roles.manage',
  'platform.roles.assign'
)
WHERE role."context" = 'PLATFORM'
  AND role."school_id" IS NULL
  AND role."key" = 'SUPER_ADMIN'
  AND permission."status" = 'IMPLEMENTED'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
