# Arclivo School Cloud release decision

**NOT_READY**

| Surface | Status |
| --- | --- |
| Web ERP | Workspace regression passed 338 tests with 30 database-gated skips. Workspace lint, type-check and production build remain open |
| Public school websites | Public draft-read guard added; end-to-end staging verification pending |
| Android APK generator | Zero verified APKs |
| Android distribution | Fixture delivery tested previously; real artifact delivery pending |
| iPhone PWA | Manifest and identity tests available; installed authenticated workflow pending |
| Application updates | Release and version logic covered; native and iPhone device updates pending |
| PostgreSQL | 47-migration clean chain and development seed passed. Historical upgrade and broader ERP database results remain open |
| Security | All 28 dedicated security tests and the restricted white-label distribution test passed. Broader database isolation remains unresolved |
| Infrastructure | Isolated PostgreSQL physical restore passed. Full artifact backup, live Redis rollout and staging remain open |

See the [blocker resolution report](../white-label-apps/FINAL_BLOCKER_RESOLUTION.md) for exact local results and the remaining release prerequisites.

## Verification checkpoint — 14 December 2026

- The bounded workspace unit suite passed: 79 test files and 338 tests passed,
  with 19 files and 30 database-gated tests skipped.
- Focused storage safety tests passed: 6 tests.
- Focused website-builder editor tests passed: 3 tests.
- The billing package type-check passed after adding a local PDFKit type
  declaration.
- Fresh Prisma client generation completed successfully.
- The full workspace type-check passed 19 package tasks before the sandbox
  denied access to later HRMS/attendance package processes. It therefore
  remains incomplete rather than passing or failing on a repository diagnostic.

## Marketing Phase 4 checkpoint — 14 December 2026

The marketing implementation received a scoped local check. Its verdict is **PARTIAL / NOT_READY** and does not change the project-wide `NOT_READY` decision above.

- All 32 planned marketing route types exist; 85 local sitemap URLs returned HTTP 200 with titles, canonical URLs and one main landmark. Four invalid/draft slugs returned the scoped 404.
- The marketing suite passed 30/30 tests; web TypeScript passed; scoped ESLint exited 0 with one existing Pages-directory warning; the optimized Webpack production build passed with a bounded 8 GB Node heap.
- A local sweep checked 115 unique same-origin anchor destinations with no HTTP failures. All seven guided product stops passed the live landmark/heading check. The template studio fit 390px and 320px viewports.
- Valid synthetic demo and contact submissions returned 503 because `DATABASE_URL` and staging CRM were absent. No lead, assignment, notification, public domain, Search Console outcome, or staging URL was verified.
- Full-page screenshot files were not persisted; 1024px and 768px screenshot checks, automated accessibility review, production performance measurements, and full-project regression remain incomplete.

Detailed scope, acceptance matrix and separate marketing verdicts are in [the Phase 4 marketing report](../marketing/FINAL_MARKETING_RELEASE_REPORT.md). Do not treat this checkpoint as closure of any ERP, tenant-isolation, white-label app, migration or infrastructure blocker above.
