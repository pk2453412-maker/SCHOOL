# Enterprise Website Publishing Engine Architecture

## Overview
Phase 15 establishes a single centralized publishing workflow across **Arclivo School Cloud** via `@arclivo/website-builder` (`publishing/`, `seo/`, `analytics/`, `publishing-ui/`, `jobs/`) and `apps/web/src/server/publishing/`. Every school independently manages its candidate releases, approval reviews, scheduled launches, redirects, SEO metadata, analytics, and rollbacks using shared PostgreSQL tables and VPS storage.

## Publishing Sequence (`publishApprovedWebsiteRelease`)
1. Authenticate school or platform actor (`runAuthorizedWebsiteTx`) and require `school.website.publish` or `platform.websites.publish` (strictly withholding publication rights from design-only roles).
2. Acquire transaction-scoped PostgreSQL advisory lock (`pg_advisory_xact_lock(hashtext(websiteId), hashtext('publish'))`) to prevent concurrent live release races.
3. Re-validate `validateReleaseCandidate`: school operational status (`!== SUSPENDED`), active subscription entitlement (`canPublishWebsite`), immutable snapshot Zod integrity, component registry compatibility, approved CMS revisions, and verified public media consent (`consentStatus !== 'REVOKED'`).
4. Verify an `APPROVED` record exists in `website_publication_approvals` matching the exact SHA-256 `validationHash` of the candidate snapshot (`canonicalStringifySnapshot`).
5. Mark prior live `PUBLISHED` releases `SUPERSEDED`, activate the candidate release atomically (`website.publishedReleaseId`), insert `WebsitePublication`, `WebsitePublicationEvent`, `WebsiteReleaseAsset`, and `PublicationOutboxEvent` rows, and record a post-commit `WebsiteHealthSnapshot`.
6. Purge school-scoped Redis caches (`invalidatePublishedWebsiteCache`).
