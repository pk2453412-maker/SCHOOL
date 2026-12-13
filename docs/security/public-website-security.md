# Public Website Security

## Threat Mitigations & Architectural Enforcement

| Threat Surface | Enforced Safeguard |
| --- | --- |
| **Cross-Tenant Rendering & Data Leakage** | Hostname normalized & validated in `proxy.ts` against `resolvePublicDomain()` (`app.public_domain_resolution`); `loadPublishedWebsite()` binds `app.current_school_id` RLS and loads only `PUBLISHED` school-scoped releases. |
| **Host Header Injection / Canonical Spoofing** | Untrusted `Host` headers are stripped/replaced cleanly via verified `mapping.hostname` and `mapping.primaryHostname`; canonical URLs are generated exclusively from verified database hostnames. |
| **Arbitrary Code / Stored XSS / CSS Injection** | `configKeySchema` & `safeTextSchema` reject `<`, `>`, event handlers (`onClick`, etc.), `__proto__`, `html`/`script` injection keys, `javascript:`, `vbscript:`, `data:text/html`, and CSS `expression()`/`url()`. Rich text renders through a pure React AST (`parseSafeRichText`) without `dangerouslySetInnerHTML`. |
| **Malicious Navigation / Open Redirects** | `isSafeHref()` permits only root-relative `/...` (blocking `//`), `#anchor`, or explicit `https://` links; unpublished pages are hidden in `published` navigation. |
| **Private Media & Child Privacy Exposure** | `website-media.service.ts` validates magic bytes (rejecting SVG/HTML/JS), strips JPEG EXIF/XMP/COM & PNG text/eXIf metadata segments, requires `approvedForPublic = true` + `consentStatus IN ('NOT_REQUIRED', 'VERIFIED')`, enforces composite `(fileAssetId, schoolId)` FKs, and serves via `/api/public/website-media/[schoolId]/[assetId]` with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`. |
| **Draft Leakage & Search Indexing** | Public routes query only `PUBLISHED` status rows/snapshots; draft preview tokens are SHA-256 hashed, scoped, short-lived, revocable, uncached, and marked `noindex, nofollow, noarchive`. |
| **Designer Over-Privilege** | `WEBSITE_DESIGNER` actors without `platform.websites.assign_designer` are restricted to websites with an active, non-revoked `WebsiteDesignerAssignment` record. |
| **Subscription Bypass & Plan Downgrade Safety** | Page creation and media storage limits use `pg_advisory_xact_lock` atomic quota checks (`website-entitlements.ts`); expired plans preserve all stored content and enter read-only state rather than deleting data. |
