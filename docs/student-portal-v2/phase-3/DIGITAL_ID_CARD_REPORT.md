# Digital ID Card, Certificates & Document Validation Report (Phase 3)

## API Contract Bugs Caught & Fixed
- **ID Card fields**: Fixed `StudentDocumentsView.tsx` to match `getOwnStudentIdCardAndCertificates()` (`issuedAt`, `expiresAt`, `qrReferenceCode`, `orientation`, `primaryColorHex`, `accentColorHex`, `headerText`, `footerText`, `schoolName`, `schoolLogoUrl`, `photoUrl`, `pdfUrl`).
- **Certificate fields**: Fixed `issuedDate` (was `issuedAt`), added `signatoryName` / `signatoryTitle` display, and added real `certificateRequests[]` history + submission modal (`POST /api/v1/school/self-service/requests` with `DOCUMENT_REQUEST`).
- **Common Document Viewer**: Non-inverted protected PDF preview modal (`bg-white` iframe) shared across ID card, certificates, report cards, and admit cards.

## Automated Document & Security Verification
- `pnpm vitest run --config vitest.documents.config.ts` (`packages/students/qa/phase3-document-artifacts.qa.ts`): **PASS (1/1, 2434ms)** — generates and validates every registered student ID card and certificate preset.
- `pnpm vitest run --config vitest.security.config.ts tests/security/student-document-studio-security.test.ts`: **PASS (8/8)** — enforces school scoping, ownership, safe asset paths, and template security.

## Remaining External Checks
- Physical ID card and certificate printing on paper/PVC stock requires physical printer hardware and is explicitly **NOT VERIFIED**.
