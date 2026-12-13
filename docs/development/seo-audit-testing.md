# Technical SEO Audit Testing Guide

## Deterministic Checks Verified (`phase15-publishing-and-seo.test.tsx`)
- Canonical normalization (`resolveCanonicalUrl`) across trailing slashes, casing, and reserved route blocking (`/admin/*`).
- Genuine reciprocal `hreflang` alternates (`buildReciprocalHreflangAlternates`) omitting fabricated locales on single-language sites.
- Escaped XML sitemap generation (`buildSchoolSitemapEntries`, `renderSitemapXml`, `renderSitemapIndexXml`) excluding `isDraftOrPrivate`, `noIndex`, `isRedirectOnly`, and cross-tenant URLs.
- Redirect loop/chain (>3 hops)/open-redirect (`//...`) protection (`validateRedirectCandidate`, `matchActiveRedirect`).
- Strict SSRF private-subnet rejection (`isSsrfSafeExternalUrl`) and 100-point category audit score (`runDeterministicSeoAudit`).
- Search Console/Bing verification token sanitization (`verificationInputSchema`) and validated JSON-LD (`buildValidatedJsonLdGraph`).
