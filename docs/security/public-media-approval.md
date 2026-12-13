# Public Media Approval & Publication Consent Policy

## Consent-Gated Delivery
- Uploading campus photographs or uploading media for draft content does NOT make those files publicly downloadable.
- `publication_consent_records` tracks per-asset `approval_status` (`NOT_REQUIRED`, `PENDING`, `VERIFIED`, `REVOKED`), `publication_purpose`, reviewer user ID, and optional offline `consent_reference`.
- Public website album rendering (`loadPublicGalleryAlbumItems`) joins `gallery_items` against `website_media_references` requiring `"approved_for_public" = true` AND `"consent_status" IN ('NOT_REQUIRED', 'VERIFIED')`.

## Revocation Propagation
- Revoking consent via `/portal/website/cms/media-consents` sets `approval_status = 'REVOKED'`, records `withdrawn_at` and `withdrawal_reason`, updates `website_media_references.approved_for_public = false`, writes a `CMS_MEDIA_CONSENT_UPDATED` audit log entry, and calls `invalidatePublishedWebsiteCache(schoolId)`.
