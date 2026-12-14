# Google Indexing Readiness

## Technical prerequisites observed locally

- `/sitemap.xml` returned HTTP 200 with 85 canonical URLs.
- `/robots.txt` returned HTTP 200, allows the marketing host, excludes private prefixes, and points to the local sitemap.
- Draft resource slugs were excluded from the sitemap and returned HTTP 404.
- Marketing pages have absolute local canonicals because metadata uses the local fallback URL when `APP_URL` is absent.

## Not externally verified

No production host is approved/configured in this environment. Search Console ownership verification, sitemap submission, crawl, index coverage, and actual indexed URLs were not tested. The local `localhost` canonical must not be used for launch.

## Manual launch steps

1. Set `APP_URL` to the approved HTTPS marketing origin and configure matching platform marketing-domain routing.
2. Confirm legal copy, public contact information, pricing, and content publication approval.
3. Deploy to an authorized staging origin and verify metadata/canonicals, sitemap, robots, redirects, and all public pages over HTTPS.
4. Verify the domain in the organization’s Search Console, submit the sitemap, then record observed crawl/index results with the observation date.
