# Website Rollback & Unpublish Architecture

## Safe Rollback Verification (`evaluateRollbackEligibility`)
1. Requires explicit `school.website.rollback` or `platform.websites.rollback` permission and confirmation in `RollbackDialog`.
2. Re-validates snapshot schema compatibility, registered component availability, and media asset health/consent across every asset referenced by the historical snapshot.
3. Explicitly blocks rollback if any image referenced by the historical version has revoked publication consent (`REVOKED`) or missing storage files.
4. Activates the historical release cleanly via the same atomic release pointer engine while preserving all newer releases (`SUPERSEDED`) and leaving student, fee, admission application, and ERP tables untouched.

## Controlled Unpublishing
`unpublishSchoolWebsite` moves `website.publicationStatus` to `UNPUBLISHED`, removes the school's URLs from public `sitemap.xml`, emits `Disallow: /` in `robots.txt`, and preserves all drafts and historical releases cleanly without automatic asset deletion.
