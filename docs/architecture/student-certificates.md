# Phase 17 Architecture — Student Certificate Issuance & Immutable Snapshots

## Supported Certificate Types
- `BONAFIDE`
- `TRANSFER`
- `SCHOOL_LEAVING`
- `ENROLLMENT_CONFIRMATION`
- `CHARACTER`
- `STUDY`

## Approval & Issuance State Machine (`student_certificates`)
1. `DRAFT`: Created from student master/enrollment/guardian state (`draftStudentCertificate`).
2. `APPROVED`: Reviewed and approved by an actor holding `students.approve_certificate`.
3. `ISSUED`: Official issuance (`students.issue_certificate`) allocates a sequential school-scoped `CERT-YYYY-XXXX` number via `nextTenantNumber`, locks an `issued_snapshot` JSONB payload, renders an archive PDF via `generateStudentCertificatePdf` (`pdfkit`), and writes it privately to `certificates` VPS storage.
4. `CANCELLED` / `SUPERSEDED`: Cancelled certificates retain full history; `REISSUE` marks the superseded certificate `SUPERSEDED` and creates an approved replacement record pointing `reissued_from_id` back to the prior certificate. Editing existing PDF binaries is never substituted for controlled reissuance.
