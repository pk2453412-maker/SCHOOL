# Phase 3 — Digital ID Cards, Certificates & Unified Documents Report

- `/portal/parent/documents` upgraded to `ParentDocumentsView.tsx`, connected directly to `GET /api/v1/school/self-service/parent/documents?studentId=` (`getVerifiedGuardianUnifiedDocuments`).
- Categories supported: Digital Student ID Card (wallet-style preview of active official issued card + official PDF download + correction/replacement link; zero decorative fake QR codes), Certificates, Report Cards, Admit Cards, Fee Receipts, and Verified School Documents.
- Automated artifact & security verification:
  - `vitest.documents.config.ts` (`phase3-document-artifacts.qa.ts`): **1/1 PASS** (validates every registered student ID card and certificate preset).
  - `student-document-studio-security.test.ts`: **1/1 file, 8/8 tests PASS**.
  - `ParentDocumentsPanel.test.tsx`: **2/2 PASS**.
- Physical printing and live DB PDF rendering against seeded Family A–D records remain **NOT TESTED / BLOCKED** until QA Compose DB (`55433`) is online.
