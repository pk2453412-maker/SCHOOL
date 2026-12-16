-- The auth resolver needs to read a user's active platform role requirements
-- during sign-in. Scope assignment visibility to the user authenticated by
-- password; expose only active platform role definitions.
GRANT SELECT ON "platform_role_assignments", "roles" TO arclivo_auth;

CREATE POLICY "auth_resolver_platform_role_assignments_read"
  ON "platform_role_assignments"
  FOR SELECT TO arclivo_auth
  USING (
    "status" = 'ACTIVE'
    AND "revoked_at" IS NULL
    AND "starts_at" <= CURRENT_TIMESTAMP
    AND ("expires_at" IS NULL OR "expires_at" > CURRENT_TIMESTAMP)
    AND EXISTS (
      SELECT 1
      FROM "platform_memberships" AS membership
      WHERE membership."id" = "platform_role_assignments"."membership_id"
        AND membership."user_id" = NULLIF(current_setting('app.auth_user_id', true), '')::uuid
        AND membership."status" = 'ACTIVE'
    )
  );

CREATE POLICY "auth_resolver_platform_roles_read"
  ON "roles"
  FOR SELECT TO arclivo_auth
  USING (
    "context" = 'PLATFORM'
    AND "school_id" IS NULL
    AND "is_active"
    AND "archived_at" IS NULL
  );
