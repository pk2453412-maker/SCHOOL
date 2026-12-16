# Website Designer test report

Role key WEBSITE_DESIGNER. Local demo sign-in and profile identity were verified in the earlier browser pass. The local role inventory showed 13 enabled permissions.

| Measure | Result |
|---|---|
| Role-specific pages tested | 1, the website directory |
| Authorization checks | 2, view allowed and designer assignment denied |
| Active website assignments | 0 |
| Website directory API records | 0 |
| Browser page result | Empty assigned-sites state after the permission fix |
| Content or publication workflows | 0 |
| Verdict | PARTIAL, NOT_READY |

The permission regression had previously exposed websites outside the designer's assignment scope. The evaluator now checks the exact requested permission. The test account has no active assignment, so an empty directory is expected. Page editing, preview, saved sections, templates, SEO changes, review, publish, rollback, and domain changes were not performed.

See BUG_FIX_REGISTER.md and API_TEST_REPORT.md.
