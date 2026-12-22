# 05 — Student Management Workflows (Phase 03)

- **Directory (`app/(admin)/people.tsx`):** Server-side paginated (`PAGE_SIZE=20`) search (300ms debounce), Active/Archived status filter sheet, branch/session cache scoping, pull-to-refresh, quick-action chips.
- **Admission Wizard (`app/(leadership)/students/create.tsx`):** Existing 3-step wizard (Student Details → Branch/Class Placement → Primary Guardian) with `YYYY-MM-DD` validation and real duplicate check (`POST /api/v1/school/students/metadata` `CHECK_DUPLICATES`) before `POST /api/v1/school/students`.
- **Profile & Lifecycle Actions (`app/(leadership)/students/[id].tsx`):**
  - Displays enrollment, roll number, branch, personal details, linked guardians, ID cards, certificates, and documents.
  - **Generate ID Card:** `POST /api/v1/school/students/[id]/id-card` (`PORTRAIT`).
  - **Issue / Draft Certificate:** BottomSheet with verified `certificateTypes` (`BONAFIDE`, `TRANSFER`, `SCHOOL_LEAVING`, `CHARACTER`, `STUDY`, `ATTENDANCE`, `ACHIEVEMENT`, `PARTICIPATION`) → `POST /api/v1/school/students/[id]/certificates`.
  - **Transfer Student:** `INTERNAL_BRANCH` / `EXTERNAL_TRANSFER` → `POST /api/v1/school/students/[id]/transfer` (`issueTransferCertificate` auto-set for external transfer).
  - **Withdraw / Graduate:** Reason validation + `ConfirmationDialog` → `POST /api/v1/school/students/[id]/withdraw` (preserves history, revokes access).
- **Bulk Promotion (`app/(leadership)/students/promotions.tsx`):**
  - Select source & target session (blocks identical source/target and locked targets), target branch, source/target class & section.
  - Preview (`POST /api/v1/school/students/promotions/preview`) flags ineligible / already-enrolled students (`SKIP`).
  - Tap eligible row to cycle `PROMOTE` → `RETAIN` → `GRADUATE`.
  - Confirm & execute (`POST /api/v1/school/students/promotions/execute`) with unique `idempotencyKey`.
- **Bulk Import & Export (`app/(leadership)/students/import-export.tsx`):**
  - Export `DIRECTORY`, `CLASS_WISE`, `BRANCH_WISE`, `ADMISSION_RECORDS`, `GUARDIAN_CONTACTS`, `ENROLLMENT_HISTORY`, `CERTIFICATES` in `CSV`, `XLSX`, or `PDF` via `POST /api/v1/school/students/export`.
  - Direct template links (`/api/v1/school/students/import?template=csv|xlsx`) + secure web studio link for multi-column CSV/XLSX mapping/upload.
- **Not yet native on mobile:** Student photo camera crop/upload, inline master-record edit form, multi-document PDF upload picker, native CSV/XLSX file picker inside app (currently delegated cleanly to web studio).
