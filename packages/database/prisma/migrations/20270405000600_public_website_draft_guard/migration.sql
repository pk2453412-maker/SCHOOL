-- Tenant and public policies are permissive by default. Restrict draft reads
-- when the public rendering transaction also carries a tenant identifier.
CREATE POLICY "website_pages_public_context_no_drafts" ON "website_pages"
  AS RESTRICTIVE FOR SELECT TO arclivo_app
  USING (current_setting('app.public_website_resolution', true) IS DISTINCT FROM 'enabled'
         OR "status" = 'PUBLISHED');

CREATE POLICY "website_releases_public_context_no_drafts" ON "website_releases"
  AS RESTRICTIVE FOR SELECT TO arclivo_app
  USING (current_setting('app.public_website_resolution', true) IS DISTINCT FROM 'enabled'
         OR "status" = 'PUBLISHED');
