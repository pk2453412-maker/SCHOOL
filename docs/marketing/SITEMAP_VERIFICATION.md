# Sitemap Verification

The local `GET /sitemap.xml` response was HTTP 200 and contained **85 unique URLs**:

- 29 primary static marketing paths.
- 20 available website templates.
- 30 catalog help guides.
- 6 catalog resources marked `PUBLISHED`.

Draft catalog resources and the `/privacy-policy` compatibility alias are omitted. The alias remains accessible and canonicalizes to `/privacy`. Unknown template/resource/help slugs are not added. Each of the 85 URLs returned HTTP 200, a title, canonical, and one main landmark in the local HTTP sweep; no duplicate titles were found.

Published CMS articles are merged at request time only when the public database query returns them. This environment has no `DATABASE_URL`, so no CMS additions could be counted or checked. Production must provide a valid `APP_URL` and platform marketing domain. The tenant website sitemap branch is unchanged and remains host-specific.
