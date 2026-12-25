# Admission Manager UI audit

## Reviewed surfaces

- Six web admissions routes and the shared `SchoolAdmissionsIntakeView` / CMS application surfaces.
- Public `admissions` and `online-application` CMS page renderers.
- Android leadership application list, enquiry list and application detail.
- Mobile permission capability mapping for `ADMISSION_MANAGER`.

## Changes in this phase

- Enabled `/apply` as a Phase 11 supported page type.
- Removed the public form’s hard-coded fallback session and classes. Closed/missing configuration now produces a clear closed state.
- Added required-step errors and configured class/date checks.
- Limited files to the six-document intake schema and changed upload copy so receipt is not represented as document verification.
- Preserved the existing school branding/container and multi-step layout.

## Known usability gaps

- Public fields are fixed and do not reflect the configured form definition.
- No draft-save progress, applicant correction workspace, accessible document preview, or resume after refresh.
- Android detail lists file names but has no document verify/reject/correction action; list filters cover fewer states than the schema.
- Web application route aliases are redirects/shared surfaces, not a separate application pipeline or dashboard.
- No browser/emulator screenshots were captured because this run had no authenticated QA school or Android runtime session. Screenshot directories contain status notes rather than fabricated evidence.
