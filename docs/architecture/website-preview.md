# Website Preview System

## Authorized Draft Preview & Responsive Toolbar

Authorized school staff (`school.website.preview`) and authorized platform admins/assigned designers (`platform.websites.preview` + `WebsiteDesignerAssignment`) can inspect draft websites prior to publication:

1. **In-portal / Platform Responsive Preview Toolbar**:
   - `WebsitePreviewToolbar` (`apps/web/src/components/website-builder/WebsitePreviewToolbar.tsx`) renders inside `@arclivo/ui` admin and school workspaces (`/admin/websites/[websiteId]/preview`, `/website/preview`, `/portal/website/preview`, `/dev/website-builder/preview`).
   - Supports viewport switching (`1440px`, `1280px`, `768px`, `390px`, `360px`), page switching, template/status indicators, manual refresh, and secure new-tab launch (`rel="noopener noreferrer"`).
2. **Short-Lived Tokenized Full-Page Preview (`/preview/website/[token]`)**:
   - Token creation generates 32 cryptographically random bytes (`base64url`) and stores only the **SHA-256 hex digest** (`WebsitePreviewToken.tokenHash`), optional `releaseId`, `pageSlug`, and a 30-minute `expiresAt` timestamp.
   - Raw preview tokens are never persisted in the database or written to `audit_logs`.
   - Tokens may be revoked immediately via `DELETE /api/v1/school/website/preview/[tokenId]` (`revokeSchoolWebsitePreviewToken()`).

## Preview Security & Search Engine Isolation

- `loadAuthorizedWebsitePreview()` uses transaction-local RLS (`app.preview_token_resolution = 'enabled'` and `app.preview_token_hash`), rejecting invalid formats, expired tokens, and revoked tokens (`revokedAt IS NOT NULL`).
- Preview routes emit `X-Robots-Tag: noindex, nofollow, noarchive`, `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy` headers in `apps/web/next.config.ts`. Preview renders are never cached in Redis.
