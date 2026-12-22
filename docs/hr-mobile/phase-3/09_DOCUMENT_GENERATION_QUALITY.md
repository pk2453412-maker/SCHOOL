# 09 — Fictional PDF Document Generation & Quality Evidence (Phase 3)

Generated directly from repository PDF engines via `tests/qa/hr-phase3-pdf-artifacts.test.ts` (**PASS in 38ms**).
All files saved under `artifacts/qa/hr-mobile-phase3/docs/` with manifest `pdf-manifest.json`.

| Fictional PDF Artifact | Engine | Bytes | `%PDF-` / `%%EOF` | Zero `NaN`/`undefined` | Visual/Hardware Notes |
| --- | --- | --- | --- | --- | --- |
| `fictional-payslip.pdf` | `@arclivo/payroll` | `2,456` | **PASS** | **PASS** | Scenario E (`₹25k + ₹5k + ₹2k − ₹2.5k = ₹29.5k`); physical print not tested |
| `fictional-employee-id-portrait.pdf` | `@arclivo/hrms` | `2,445` | **PASS** | **PASS** | Portrait A4 grid; **QR is SHA-256 visual matrix (BUG-HR-P3-QR01)** |
| `fictional-employee-id-landscape.pdf` | `@arclivo/hrms` | `2,359` | **PASS** | **PASS** | Landscape A4 grid; **QR is SHA-256 visual matrix (BUG-HR-P3-QR01)** |
| `fictional-experience-certificate.pdf` | `@arclivo/hrms` | `2,008` | **PASS** | **PASS** | A4 bordered certificate; physical print not tested |
| `fictional-offer-letter.pdf` | `@arclivo/hrms` | `2,220` | **PASS** | **PASS** | Immutable offer snapshot PDF |
| `fictional-attendance-register.pdf` | `@arclivo/attendance` | `2,117` | **PASS** | **PASS** | Register summary PDF |
| `fictional-hr-report.pdf` | `@arclivo/hrms` | `1,629` | **PASS** | **PASS** | Landscape A4 workforce summary |

> **Honest QR Quality Finding (BUG-HR-P3-QR01):** `packages/hrms/src/documents/pdf.ts` (`drawQrVectorMatrix`) currently renders a deterministic 15×15 SHA-256 hash grid rather than a Reed-Solomon ISO/IEC 18004 QR code. Before relying on printed employee ID cards for optical camera scanning, replace `drawQrVectorMatrix` with the real `qrcode` encoder.
