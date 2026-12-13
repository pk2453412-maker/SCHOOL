# Private Employee Documents, ID Cards & Certificates

- **Private VPS Storage**: Uploaded documents and portraits validate MIME/size limits (`assertUploadSize`), inspect magic bytes (`inspectUploadedFileSignature`), and persist via `writeHrmsPrivateFile` under `storage/private/schools/{schoolId}/employees/{employeeId}/{bucket}/{fileId}`. Files are served only via authenticated permission- and branch-checked endpoints.
- **Employee Identity Cards**: Portrait (`54x85.6mm`) and Landscape (`85.6x54mm`) print PDFs via `pdfkit` excluding home addresses, salary, and banking numbers. Public QR verification (`/api/v1/public/employee-id-cards/verify`) returns only card status, school, name, employee code, and designation.
- **Certificates & Letters**: Generates immutable PDF snapshots for `APPOINTMENT_LETTER`, `JOINING_LETTER`, `CONFIRMATION_LETTER`, `EXPERIENCE_CERTIFICATE`, `RELIEVING_LETTER`, `PROMOTION_LETTER`, `SALARY_REVISION_LETTER`, and `EMPLOYMENT_VERIFICATION`.
