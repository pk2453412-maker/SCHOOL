# Website CMS Media, Documents & Private Intake Storage

## VPS Persistent Storage Engine (`@arclivo/storage`)
All files remain stored on persistent local VPS directories partitioned by tenant (`schools/<schoolId>/...`), never external S3/Firebase/Cloudinary buckets or database BLOBs.

## Visibility Separation
- **Public Approved Buckets**:
  - `WEBSITE`, `GALLERY`, `BANNERS`, `BRANDING`, `DOWNLOADS`, `DISCLOSURES`, `VIDEOS`
  - Delivered through existing public media verification (`WebsiteMediaReference` + `PublicationConsentRecord`) requiring explicit `approvedForPublic = true` and consent `NOT_REQUIRED` or `VERIFIED`.
  - Withdrawing consent sets `approval_status = 'REVOKED'`, syncs `WebsiteMediaReference.approvedForPublic = false`, and purges the published site cache via `invalidatePublishedWebsiteCache`.
- **Private Protected Buckets (`createWebsiteCmsPrivateStorageKey`)**:
  - `schools/<schoolId>/website-cms/admission-applications/`
  - `schools/<schoolId>/website-cms/career-applications/`
  - `schools/<schoolId>/website-cms/alumni-registrations/`
  - `schools/<schoolId>/website-cms/draft-media/`
  - `schools/<schoolId>/website-cms/temporary-uploads/`
  - Served only to authenticated school staff holding `school.admission_applications.view_documents` via `/api/v1/school/cms/documents/[assetId]`.
- **Magic-Byte Signature Inspection**: `inspectUploadedFileSignature` validates actual `%PDF`, PNG, JPEG, and WebP header signatures during upload instead of relying solely on Content-Type headers.
- **Video Safety**: Only `https:` YouTube (`youtube-nocookie.com`) and Vimeo (`player.vimeo.com`) URLs or quota-validated VPS videos with click-to-load previews are permitted.
