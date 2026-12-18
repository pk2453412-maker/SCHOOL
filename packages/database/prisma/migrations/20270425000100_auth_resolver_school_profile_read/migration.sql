-- School discovery selects the profile relation through the auth resolver. Keep
-- this read permission limited to profiles belonging to public-eligible schools.
GRANT SELECT ON "school_profiles" TO arclivo_auth;

CREATE POLICY "auth_resolver_school_profiles"
ON "school_profiles"
FOR SELECT
TO arclivo_auth
USING (
  EXISTS (
    SELECT 1
    FROM "schools"
    WHERE "schools"."id" = "school_profiles"."school_id"
      AND "schools"."status" IN ('TRIAL', 'ACTIVE', 'PENDING')
  )
);
