# Parent documents tests

Website Parent documents page, Android document screen, digital ID card, certificate, admit-card, report-card and receipt APIs are present. The unified document service is scoped to the verified child and document permission.

- ParentDocumentsPanel tests were included in the focused web run and passed.
- Parent mobile workflow and document route source were checked; actual private-file download was not attempted because database/storage runtime is unavailable.
- ID card/certificate QR, branding, signature, dimensions, PDF generation, print, previews and device download/camera flows were not verified.
- No personal information or credentials were captured in screenshots.

Document database authorization and actual PDF content remain blocked by isolated PostgreSQL/storage and authenticated browser/native runtime availability.
