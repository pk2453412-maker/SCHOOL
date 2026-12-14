# Marketing Security Test Report

## Scope and evidence

This was a scoped marketing-surface review, not a penetration test or a full Arclivo security assessment.

- Marketing form schemas use strict objects, bounded field lengths, constrained enums, and require affirmative consultation privacy acknowledgement.
- Demo and contact endpoints have per-process rate limits of 8 and 10 requests per minute per client key, respectively.
- Sales persistence uses a database transaction, separate consent rows, activity records, and an optional idempotency key. Database-unavailable responses do not claim success.
- The sample template preview uses fictional content, local component state, and a click boundary that prevents links from escaping the studio; it cannot edit live tenants.
- JSON-LD serialization escapes `<` before insertion. The browser parsed the structured-data JSON successfully.
- Invalid and draft public slugs return 404. Marketing errors use a scoped branded error page and noindex missing-page metadata.
- Valid synthetic POSTs to both intake routes returned HTTP 503 while `DATABASE_URL` was absent; no record was persisted.

## Not tested

No penetration test, dependency/SAST report, automated security scanner, cross-tenant database test, production header/TLS inspection, multi-worker rate-limit test, configured database transaction, spam load test, or privacy-law compliance review was run in this marketing pass. Marketing rate limits use process-local state; production operators should confirm limits are shared and appropriate for their deployment topology.

The project-wide release remains `NOT_READY`; see the existing [root release report](../final-audit/FINAL_RELEASE_REPORT.md).
