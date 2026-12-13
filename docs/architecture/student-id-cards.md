# Phase 17 Architecture — Student ID Cards & Minimal-Disclosure QR Verification

## Print-Ready PDF Engine & Controlled Templates
- `identity_card_templates` stores structured JSON layout presets (`PORTRAIT` 54x85.6mm or `LANDSCAPE` 85.6x54mm, primary/accent hex colors, header/footer text, allowed `visibleFields`, and `includeQrCode`). Arbitrary HTML, CSS, or JavaScript execution is never stored or evaluated.
- `generateStudentIdCardsPdf` (`packages/students/src/documents/pdf.ts`) renders single or multi-card A4 print sheets via `pdfkit`, drawing a deterministic high-contrast vector QR code pattern and excluding sensitive residential addresses by default.
- Issued PDFs archive inside private VPS storage (`id-cards` bucket, `file_assets` `visibility = 'PRIVATE'`).

## Revocable Public QR Verification (`/api/v1/public/id-cards/verify`)
- Card numbers (`IDC-YYYY-XXXX`) and QR reference codes (`VRF-IDC-...`) pair with a 18-byte random secret hashed via SHA-256 (`qr_token_hash`) on `student_identity_cards`.
- Verification checks enforce sliding-window rate limits (30 req/min/caller), verify the token hash, check expiry and `status = 'REVOKED'`, and return **only** `{ status, verified, cardNumber, studentName, schoolName, branchName, classSection }`. Date of birth, guardian contacts, email, address, and private files are never exposed publicly.
