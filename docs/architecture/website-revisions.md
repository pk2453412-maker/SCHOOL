# Website Revisions & Release Snapshots

## Draft vs Published Separation

Public website configuration maintains strict isolation between mutable **draft configuration** and **immutable published snapshots**:

- **`WebsiteRevision`**: Records per-page sequential edits (`revision` integer + `snapshot` JSONB) whenever a school admin edits or overwrites a page.
- **`WebsiteRelease`**: Stores a frozen, complete `releaseSnapshotSchema` v1 document capturing website metadata, school public info, theme tokens, header/footer config, navigation menus, approved public media metadata, and all page layouts/sections at the moment of snapshot creation.
  - Draft releases carry `status = "DRAFT"` and update `Website.currentDraftReleaseId`.
  - Publishing (`publishSchoolWebsiteRelease` / `createOrPublishPlatformWebsiteRelease`) transactionally transitions the chosen draft release to `PUBLISHED`, archives any previous `PUBLISHED` release to `ARCHIVED`, updates `Website.publishedReleaseId` + `Website.publicationStatus = "PUBLISHED"` + `Website.publishedAt`, records an entry in `WebsitePublication`, and invalidates Redis cache keys.

## Publication Invariants

- Ordinary public requests (`loadPublishedWebsite`) query **only** `WebsiteRelease` records with `status = "PUBLISHED"` (or `WebsitePage.status = "PUBLISHED"` legacy fallback), never reading `DRAFT` state.
- Creating a release validates every section against `websiteComponentRegistry`, checks subscription entitlements (`websitePages`, premium components), and verifies that every referenced asset ID belongs to the same `schoolId` with `visibility = "PUBLIC"`, `lifecycleStatus = "ACTIVE"`, and approved `WebsiteMediaReference` / brand asset state.
- Deleting a media asset referenced by an active `DRAFT` or `PUBLISHED` `WebsiteRelease` is rejected (`409 ASSET_IN_USE`).
