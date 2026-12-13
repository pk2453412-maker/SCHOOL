# Student Result Privacy & Verification Guarantees

## Least-Privilege Access
- Students (`school.results.view.own` / `OWN`) may view and download only their own published `StudentExaminationResult`, `ExaminationAdmitCard`, and `ReportCard` PDFs.
- Guardians (`school.results.view.linked` / `LINKED`) require an active `StudentGuardianRelationship` with `canAccessAcademics = true`.
- Draft results, unapproved submissions, moderation remarks, and class comparison ranks remain blocked for student/guardian roles.
- Public QR endpoints (`/api/v1/public/admit-cards/verify`, `/api/v1/public/report-cards/verify`) validate HMAC-SHA256 digests and return minimal non-PII status metadata only.
- In-app and email publication notifications never disclose numeric scores or confidential failure details.
