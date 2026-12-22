# 04 — Connected Workflows & Visual QA Status (Phase 06)

- **28 Connected ERP Workflows:** All live PostgreSQL end-to-end checks are **BLOCKED** pending local Docker Desktop startup (`dockerDesktopLinuxEngine` offline).
- **Document & Report Card PDF Check:** `examinations/[id].tsx` links directly to `/(shared)/document-viewer` for `/api/v1/school/examinations/report-cards/[id]/pdf`; live PDF generation/inspection was **not executed** (Docker offline).
- **Visual QA (`320`–`1024px`, dark/light, Hindi/English, emulator, physical Android, iPhone Safari PWA):** **NOT CAPTURED** in this session; screens verified via React 19 + jsdom tests in `tests/phase06-principal.test.tsx`.
- **Pre-existing out-of-scope open findings:** `BUG-HR-P3-QR01` (`packages/hrms/src/documents/pdf.ts:21`) and Teacher PTM permissions (`packages/permissions/src/registry/permission-registry.ts:1029`).
