# 10 — ID Card & Certificate Verification (Phase 03)

- **Student ID Cards:**
  - Generate per student directly on `app/(leadership)/students/[id].tsx` (`POST /api/v1/school/students/[id]/id-card`, `orientation: "PORTRAIT"`).
  - List & revoke active cards on `app/(leadership)/documents/index.tsx` (`GET /api/v1/school/students/id-cards`, `POST` `action: "REVOKE"`).
- **Student Certificates:**
  - Draft per student via BottomSheet using exact `certificateTypes` enum (`BONAFIDE`, `TRANSFER`, `SCHOOL_LEAVING`, `CHARACTER`, `STUDY`, `ATTENDANCE`, `ACHIEVEMENT`, `PARTICIPATION`).
  - Approve (`action: "APPROVE"`) and Issue (`action: "ISSUE"`) on `app/(leadership)/documents/index.tsx` (`POST /api/v1/school/students/certificates`).
- **Employee ID Cards & Certificates:**
  - Reused directly from `/(hr)/documents` and `/(hr)/document-issue` (permission-gated).
- **PDF / PNG / QR / Barcode Verification Status:**
  - **NOT EXECUTED** in this session against live backend/PostgreSQL (Docker Desktop offline).
  - Pre-existing open backend finding remains documented (unchanged, out of Phase 03 scope): `packages/hrms/src/documents/pdf.ts:21` (`BUG-HR-P3-QR01`) draws a 15×15 SHA-256 visual grid instead of an ISO/IEC 18004 scannable QR code.
