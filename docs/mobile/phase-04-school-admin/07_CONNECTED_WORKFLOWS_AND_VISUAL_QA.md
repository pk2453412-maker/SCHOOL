# 07 — Connected Workflows & Visual QA Status (Phase 04)

- **25 Connected ERP Workflows:** All 25 live PostgreSQL end-to-end workflows (admission→fee, collection, partial payment, concession, refund, expense, leave, payroll, exam, result, report card, homework, library, transport, hostel, inventory, asset, visitor, announcement, website editor, branding, entitlements, role assignment, web↔mobile sync, multi-branch) are **BLOCKED** pending local Docker Desktop startup (`dockerDesktopLinuxEngine` offline).
- **Documents & Print Outputs:** PDF generation, PNG rendering, QR/barcode decoding, and print layout inspection were **NOT EXECUTED** live (Docker offline). Pre-existing `BUG-HR-P3-QR01` (`packages/hrms/src/documents/pdf.ts:21`) remains open and unchanged.
- **Visual QA (`320`–`1024px`, screenshots, emulator, physical Android, iPhone Safari PWA):** **NOT CAPTURED** in this session; screens verified via React 19 + jsdom rendering tests and strict design-system component reuse.
