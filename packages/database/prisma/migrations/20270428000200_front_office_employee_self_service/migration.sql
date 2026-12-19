-- Let front office staff use employee self-service endpoints while keeping the
-- attendance and leave authorization bound to their own linked identity.
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['OWN'::"AuthorizationScope"]
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."key" = 'FRONT_OFFICE_STAFF'
  AND p."key" IN ('attendance.view', 'leave.view', 'leave.apply', 'leave.cancel')
  AND p."status" = 'IMPLEMENTED'::"PermissionStatus"
ON CONFLICT ("role_id", "permission_id") DO UPDATE
SET "allowed_scopes" = ARRAY(
  SELECT DISTINCT scope
  FROM unnest("role_permissions"."allowed_scopes" || EXCLUDED."allowed_scopes") AS scopes(scope)
);

UPDATE "authorization_versions"
SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
