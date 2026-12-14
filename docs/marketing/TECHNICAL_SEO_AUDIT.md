# Technical SEO Audit

## Local result

All 85 URLs returned by `/sitemap.xml` returned HTTP 200 and had a non-empty title, a canonical URL, and one main landmark in the local route audit. Titles were unique across those 85 URLs. Four unknown or draft dynamic slugs returned 404; the browser verified the branded marketing recovery page and its `robots: noindex` metadata.

The marketing layout provides an `APP_URL`-based `metadataBase`, defaulting to `http://localhost:3000` when absent or invalid. The current environment has no `APP_URL`, so the production canonical domain is not established. Home-page metadata includes an original 1200×630 Open Graph/Twitter image; the shared organization/software structured data describes web-browser software and makes no native mobile or certification claim.

`robots.txt` allows the configured marketing host, disallows private route prefixes, and includes the sitemap URL. Admin, portal, and API host categories remain disallowed. The school-domain sitemap and robots branches remain separate.

## External outcomes

Google Search Console ownership, sitemap submission, indexing, query rankings, and search snippets were not available to verify. No production domain, Search Console account, or deployed public URL was supplied. See [Google indexing readiness](GOOGLE_INDEXING_READINESS.md).
