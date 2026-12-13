# Content Approval, Revision History & Separation of Duties

## Five-State CMS Workflow
All CMS records track lifecycle status explicitly:
- `DRAFT` — Initial or edited state editable by authors (`school.cms.content.create`, `school.cms.content.update`).
- `IN_REVIEW` — Submitted for moderation (`POST /api/v1/school/cms/content/[id]/submit-review`).
- `CHANGES_REQUESTED` — Returned with mandatory reviewer feedback.
- `APPROVED` — Verified by a reviewer and eligible for future published release snapshots.
- `ARCHIVED` — Retired from public presentation.

**Important Separation**: Approving a CMS record marks that revision eligible for website consumption; it does not grant unrestricted production website publishing overrides (which are reserved for Phase 15 release publishing, rollback, and scheduling governance).

## Separation of Duties & Immutable Revisions
- `canUserReviewOrApproveRevision` blocks self-approval when `authorUserId === reviewerUserId`.
- Every save appends an immutable snapshot to `cms_content_revisions` (`(school_id, entry_id, version)` unique constraint).
- `restoreRevisionIntoDraft` copies an older revision snapshot forward as a new `DRAFT` revision without rewriting historical rows.
- `audit_logs` records review requests, approvals, rejections, restorations, and CSV exports.
