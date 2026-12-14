# Marketing Launch Checklist

**Current outcome: NOT READY for commercial launch.** A successful local build or route test is not production approval.

## Code and QA

- [x] All 32 planned marketing route types exist; the local sitemap exposes 85 tested URLs.
- [x] Marketing test suite: 30/30 pass.
- [x] Web app TypeScript check and production Webpack build pass with bounded heap.
- [x] Scoped lint exits 0 (one existing Pages-directory warning).
- [x] 115 unique internal link destinations checked; no HTTP failures.
- [x] Mobile template overflow, duplicate demo landmarks/headings, opaque home label, preview escape, and generic 404 issues fixed and regression-covered.
- [ ] Complete design review and saved screenshot gallery at 1440, 1024, 768, 390 and 320 widths.
- [ ] Automated accessibility, contrast, screen-reader and full keyboard review.
- [ ] Production-style performance and transfer measurement.
- [ ] Complete repository regression and security review in a clean release checkout.

## External configuration and commercial approval

- [ ] Approved public domain, `APP_URL`, DNS, TLS and environment-specific host values.
- [ ] Staging database, migrations, published CMS, sales CRM roles and notification sandbox configured.
- [ ] Synthetic demo/contact leads persist; consent, idempotency, assignment, follow-up and notifications verified.
- [ ] Approved pricing catalog and plan entitlements published.
- [ ] Legal, privacy, data protection, consent, retention and refund pages approved by authorized owners.
- [ ] Verified public contact details, support coverage, sales owner and response expectations.
- [ ] Marketing claims approved against delivered product availability.
- [ ] Security headers, production rate-limit topology, monitoring, backup and rollback verified.
- [ ] Google Search Console property verified and sitemap submitted; indexing checked separately after deployment.

Owners and evidence needed are listed in [remaining blockers](REMAINING_BLOCKERS.md).
