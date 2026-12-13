# Reusable Multilingual Message Templates Engine

- **44 Built-In EN/HI Templates**: `BUILT_IN_COMMUNICATION_TEMPLATES` (`packages/communication/src/templates/index.ts`) provides curated English (`en`) and Hindi (`hi`) templates covering Admissions, Attendance, Fees, Payroll, Examinations, Homework/LMS, Transport, Hostel, Library, HR, PTM, Announcements, and Security.
- **Safe Variable Interpolation**: `renderSafeTemplate` permits only explicitly declared `{{variable}}` tokens (throwing on disallowed variable keys), strips newlines, and applies strict HTML escaping when generating responsive HTML emails.
- **Versioned Approval & Mapping**: Custom edits create new `MessageTemplateVersion` revisions in `PENDING_APPROVAL`, require `school.communication.templates.approve`, and map cleanly to Meta WhatsApp categories (`UTILITY`/`AUTHENTICATION`/`MARKETING`) and India DLT `dltTemplateId` values via `ProviderTemplateMapping`.
