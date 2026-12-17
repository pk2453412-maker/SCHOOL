# Focused QA bug fixes

Both reproduced issues were in the QA source inventory. No application behavior was changed.

| Bug ID          | Feature                      | Test             | Severity | Expected                                                                       | Actual                                                                                                        | Fix                                                                                       | Regression       |
| --------------- | ---------------------------- | ---------------- | -------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------- |
| QA-BUG-DISC-001 | QA-ROUTE-FEATURE-ID          | QA-DISCOVERY-003 | MEDIUM   | Distinct App Router paths receive distinct stable feature IDs.                 | Replacing every path separator with the same delimiter produced WEB_PORTAL_ATTENDANCE_REPORTS for both paths. | Normalize each path segment separately and preserve segment boundaries in the stable ID.  | QA-DISCOVERY-003 |
| QA-BUG-DISC-002 | QA-NAVIGATION-ROUTE-MATCHING | QA-DISCOVERY-004 | LOW      | Navigation links match dynamic or optional catch-all App Router page patterns. | Exact string matching classified 5 valid navigation destinations as having no page source.                    | Add pattern matching for named dynamic segments and optional/required catch-all segments. | QA-DISCOVERY-004 |

Structured evidence and reproduction status are in AUTOMATIC_BUG_FIX_REGISTER.json.
