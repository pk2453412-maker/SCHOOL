# Document Issuance Workflow

Both ID cards and certificates enforce strict separation between **unissued preview/sample generation**, **draft creation**, **administrative approval**, **official immutable issuance**, and **auditable revocation/replacement**.

## 1. Sample Previews vs Official Issuance

- **Live Previews & Sample Exports** (`action: "SAMPLE"`, `actionMode: "DRAFT_ONLY"`):
  - Display clear `"SAMPLE DRAFT"` / `"DRAFT — NOT OFFICIAL"` watermarks across generated sample artifacts.
  - Never allocate or consume sequential official tenant series numbers (`number_series`).
  - Point QR codes to non-verified sample preview endpoints (`/verify/id-card?sample=1`, `/verify/certificate?sample=1`).
- **Official Issuance**:
  - Uses `allocateUniqueDocumentNumber()` atop transactional `@arclivo/database/numbering` (`nextTenantNumber`) with tenant series keys aligned with existing ERP series (`STU_IDC_<YEAR>` -> `IDC-<YEAR>-0001`, `STU_CERT_<YEAR>` -> `CERT-<YEAR>-0001`), verifying non-collision against existing records.
  - Generates per-document opaque non-guessable QR references (`IDC_<12-HEX>` / `CRT_<12-HEX>`) and 24-byte random secret tokens whose SHA-256 hash (`qr_token_hash`) is persisted in PostgreSQL (`student_identity_cards` / `student_certificates`).
  - Renders official PDF + high-resolution PNG files into tenant-isolated `PRIVATE` storage (`file_assets` + `storage/private/schools/...`) with SHA-256 checksums.

## 2. Student ID Card Lifecycle (`apps/web/src/server/students/student-document-studio.service.ts`)

1. **Eligibility & Tenant Validation**: Server resolves authorized caller permissions (`students.generate_id_card`) and validates every selected student ID belongs to the authenticated `school_id` and allowed campus branch.
2. **Issue (`ACTIVE`)**: Inserts record into `student_identity_cards`, persists immutable `card_snapshot` + private asset IDs, and records `students.id_card.issued` in `audit_logs`.
3. **Revoke (`REVOKED`)**: Marks compromised/lost cards `REVOKED` with timestamp, actor ID, and required reason via `/api/v1/school/students/[id]/id-card`.
4. **Reissue (`REPLACED` -> new `ACTIVE`)**: Atomically supersedes the prior card as `REPLACED` while preserving historical database rows, private PDF/PNG archives, and audit trail (`students.id_card.reissued`).

## 3. Certificate Approval & Statutory Lifecycle

1. **Draft (`DRAFT`)**: Authorized staff create drafts (`action: "DRAFT"` or `BULK` with `DRAFT_ONLY`). Assigns temporary reference `CERT-DRAFT-...` without consuming official numbers.
2. **Workflow Guards**:
   - **Bonafide & Enrollment Confirmation Guard**: Rejects students who do not hold an `ACTIVE` enrollment in `student_enrollments` for the session (`requiresActiveEnrollment: true`).
   - **Transfer & School Leaving Certificate Guard**: Generating or previewing a Transfer or School Leaving Certificate never mutates `students.status` automatically (`WITHDRAWN`/`TRANSFERRED` remains governed by dedicated lifecycle actions).
   - **Template Variable Validation**: Missing or unknown `{{...}}` placeholders block `ISSUE` / `ISSUE_IMMEDIATELY` until resolved.
3. **Approval (`APPROVED`)**: Requires `students.approve_certificate` permission; records `approved_by_user_id`.
4. **Official Issuance (`ISSUED`)**: Allocates permanent `CERT-<YEAR>-NNNN` number, assigns cryptographic `qr_reference_code` + `qr_token_hash`, renders immutable PDF & PNG, writes `file_assets`, and stamps `issued_date` + `issued_by_user_id`.
5. **Cancel (`CANCELLED`) & Reissue (`SUPERSEDED` -> new `APPROVED`)**: Preserves original issued certificate and snapshot permanently, logs correction reason, creates replacement certificate linked via `reissued_from_id`, and invalidates/updates public verification status (`REVOKED` / `REPLACED`).
