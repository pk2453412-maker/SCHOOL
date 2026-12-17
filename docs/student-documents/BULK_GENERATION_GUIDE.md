# Bulk Generation & Print Export Guide

Both Document Studios support bounded, transaction-safe bulk generation for single classes, sections, campus branches, custom filtered lists, or up to 100 selected students per batch.

## 1. Bounded Batch Architecture (`BULK_CHUNK_SIZE`)

- **Savepoint Per-Record Fault Tolerance**: Inside PostgreSQL transactions (`issueStudioIdCards` and `bulkGenerateStudioCertificates`), each student record renders under a dedicated database `SAVEPOINT` (`sp_stu_id_card` / per-student validation check). Invalid or ineligible individual records (e.g., an inactive/withdrawn student on a `BONAFIDE` request, or an unauthorized cross-branch ID) are recorded into `failed: Array<{ studentId, studentName?, reason }>` without crashing valid students or rolling back the transaction.
- **Explicit Progress & Partial-Failure Reporting**: The studio renders a live progress banner during generation and displays an explicit summary (`Succeeded: N · Failed: M`) with exact per-student failure reasons (`BulkResultReport`).
- **Idempotency Support**: Bulk certificate issuance requests support an optional `idempotencyKey` schema field to prevent accidental double issuance on retries.

## 2. Export Formats & Archive Packaging (`packages/students/src/documents/zip.ts`)

| Studio | Export Format | Contents | Use Case |
| :--- | :--- | :--- | :--- |
| ID Cards | `PDF_INDIVIDUAL` | Multi-page CR80 PDF (paired front & back per student) | Direct duplex PVC card printer batches |
| ID Cards | `PDF_A4_SHEET` | Imposed A4 front + mirrored back PDF sheets (`3×3` or `2×4`) | Standard laser office printing & cutting |
| ID Cards | `ZIP_BUNDLE` | Individual student PDFs + 300-DPI PNGs + `print-sheet-a4.pdf` (when >1 student) | School archive & third-party print shop delivery |
| ID Cards | `PNG_FRONT` / `PNG_BACK` | 300-DPI lossless PNG (`638 × 1011 px` or `1011 × 638 px`) | Digital LMS/parent portal preview & badge printers |
| Certificates | `PDF_COMBINED` | Multi-page vector PDF preserving mixed Portrait/Landscape page dimensions per document | Batch hall distribution / registrar signing |
| Certificates | `ZIP_INDIVIDUAL` | Named per-student `.pdf` + `-200dpi.png` files via pure-Node `createZipArchiveBuffer()` | Digital credential distribution & ERP archival |

- All bulk ZIP archives are built natively in Node via `node:zlib` (`deflateRawSync`) inside `createZipArchiveBuffer` without external CLI binaries (`zip`/`7z`) or external paid cloud object storage.
