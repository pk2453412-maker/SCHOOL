# Document Verification & Security Architecture

Student Identity Cards and Certificates implement multi-layered server-side authorization, private storage isolation, field-level privacy minimization, and cryptographic public verification.

## 1. Server-Side Tenant Isolation & RBAC

Every API route under `/api/v1/school/students/...` executes through `runStudentTransaction()` inside `apps/web/src/server/students/student-auth.ts`, setting PostgreSQL Row-Level Security tenant context (`school_id`) before querying any student, template, asset, or audit record:

- **Permissions enforced server-side**:
  - `students.view` — Read student directory and authorized photos within branch scope.
  - `students.generate_id_card` — Issue official ID cards, export A4 print sheets, revoke/reissue cards, manage ID templates.
  - `students.issue_certificate` — Draft/issue/reissue/download certificates and save templates.
  - `students.approve_certificate` — Approve statutory certificates before official issuance (`ISSUE` / `ISSUE_IMMEDIATELY`).
  - `settings.update` / `school.update` — Upload/clear school branding, principal signature, and school seal assets.
- **Cross-Tenant & Cross-Branch Guards**: Every requested `studentId` and `branchId` is validated against the authenticated membership's authorized branch list; unauthorized IDs are rejected or excluded on the server.
- **Signatory & Private Asset Protection**: Principal signatures, school seals, student photographs, and issued PDF/PNG artifacts use `visibility = 'PRIVATE'` in `file_assets` stored outside `public/` (`storage/private/...`). Unauthenticated requests to `/api/v1/school/students/documents/branding/asset?kind=signature` return `401`.

## 2. Public QR Verification Without Enumeration

- **Opaque Cryptographic References**:
  - Cards and certificates receive random non-guessable references (`IDC_<12-HEX>`, `CRT_<12-HEX>`) paired with a 24-byte random secret token `t`.
  - Only the SHA-256 hash (`qr_token_hash`) is persisted in PostgreSQL; guessing sequential certificate or admission numbers cannot enumerate records.
- **Database `SECURITY DEFINER` Routines (`20270422000100_student_document_studio`)**:
  - `public.verify_public_student_id_card(p_qr_reference_code, p_qr_token_hash)`
  - `public.verify_public_student_certificate(p_qr_reference_code, p_qr_token_hash)`
  - Executed via `/verify/id-card`, `/verify/certificate`, `/api/v1/public/id-cards/verify` (via `verifyPublicStudentIdCardQr`), and `/api/v1/public/certificates/verify` with `Cache-Control: no-store, max-age=0` and per-caller rate limiting.
  - Returns **minimum approved public fields** (reference/certificate number, verification status `ACTIVE`/`VALID`/`EXPIRED`/`REVOKED`/`REPLACED`/`NOT_FOUND`, student display name, school name, campus branch, class/section or issue date) and **never** discloses Aadhaar numbers, guardian telephone numbers, medical flags, or home addresses.

## 3. Input & Template Sanitization

- `sanitizeCertificatePlainText()` strips XML/HTML tags, `javascript:` pseudo-protocols, and NUL characters before interpolation and PDF/PNG rendering.
- `uploadSchoolDocumentBrandingAsset()` validates magic signatures (`inspectUploadedFileSignature`), size bounds (`assertUploadSize(..., 2)` MB), and `sharp` pixel normalization to safe PNG buffers.
- `writeAuditEvent()` logs every issuance, approval, cancellation, replacement, template save, and branding modification into `audit_logs` under tenant scope without exposing forbidden secret/PII metadata keys.
