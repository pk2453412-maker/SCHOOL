# Remaining blockers and untested scope

## Blocks a complete six-role release verdict

1. A fresh local Next dev-server attempt failed to serve platform routes. Requests timed out after proxy compilation, and the generated route manifest remained at `/_not-found`. Browser retesting is blocked until this runtime issue is diagnosed.
2. Most of the 83 platform page routes have not been exercised under their own role sessions.
3. The full button and form inventory has not been clicked or submitted. Mutations such as school lifecycle, billing, lead management, support access, mobile publishing, and website publication need isolated fixtures and explicit retesting.
4. Thirty database-backed tests were skipped because the dedicated platform and tenant test database URLs were not configured for this run.
5. Responsive viewport checks and screenshot evidence for each role were not completed. The browser state capture timed out, and its refreshed app listing no longer contained the expected window title.
6. Sales API and service reads passed, but the Sales Executive page itself was not browser-retested after the database grant migration.
7. Directory SQL migrations were applied, but school, branch, and domain pages need a post-migration UI retest.
8. Billing, support ticket, school provisioning, file transfer, website editing, publication, and mobile build workflows were not executed.
9. The complete workspace lint suite was not rerun after temporary audit files were removed. The web package lint passed with warnings.
10. The optimized Next production build did not complete. The latest isolated build was interrupted after more than 20 minutes without progress.
11. Production identity, production database, external providers, live payments, external DNS, staging, backups, and production deployment were intentionally outside this local audit.

## Planned scope that remains inactive

- Support ticket view, update, and close permissions are still planned in the role template.
- Other planned permissions across role templates remain inactive. They were not enabled as a workaround.
- Subscription workflows are described by the UI as not implemented. Draft plans are local fictional examples.

## Evidence after remediation

- The RBAC permission-key regression test and focused authorization suite pass.
- Full workspace regression tests pass with the skipped cases listed in REGRESSION_TEST_REPORT.md.
- Local Website Designer scope and Sales CRM read services pass with empty demo data.
- Full production build and workspace lint results are reported separately and must not be inferred from TypeScript or tests.

Overall status remains NOT_READY until the uncovered tests and release gates are completed.
