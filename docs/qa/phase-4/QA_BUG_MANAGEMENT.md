# QA bug management

Bug keys are SHA-256-derived from classification, module, role, and stable test key (or normalized title for manual reports). Repeated stable findings add an occurrence and increment the count. Severity/priority are restricted to P0–P4.

Workflow values match the database constraint: `NEW`, `UNDER_REVIEW`, `CONFIRMED`, `REPAIR_PROPOSED`, `IN_PROGRESS`, `AWAITING_VERIFICATION`, `RESOLVED`, `REOPENED`, and `DEFERRED`. Server-side transition rules reject invalid jumps. `POST /api/platform/qa/bugs/:bugId/verify` records `PASSED`, `FAILED`, or `INCONCLUSIVE` evidence. A passing linked test resolves the bug; a failing linked test reopens it; an incomplete run remains inconclusive. The simpler status patch also requires a completed passing run before it can resolve. A manual issue without a test key cannot be resolved through this policy.

Result text and bug descriptions are redacted for common bearer tokens, URL credentials, and secret assignments before prompt generation. The register records manually entered findings as QA reports, not confirmed product defects. Failure classification remains `UNKNOWN` unless supplied by a reviewed workflow.
