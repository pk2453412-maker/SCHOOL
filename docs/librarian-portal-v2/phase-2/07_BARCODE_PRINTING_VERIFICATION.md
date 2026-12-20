# 07 — Barcode Printing Verification

## Presets Implemented (`BARCODE_LABEL_PRESETS`)
- `A4_3x8`: A4 sticker sheet (`3 × 8` · 24 labels/page, `10 mm` margin).
- `A4_2x7`: A4 wide labels (`2 × 7` · 14 labels/page, `10 mm` margin).
- `A4_4x10`: A4 compact labels (`4 × 10` · 40 labels/page, `8 mm` margin).
- `SINGLE`: Single spine/cover label (`50 × 25 mm`).

## Vector PDF Generation (`POST /api/v1/school/library/barcodes/pdf`)
- Rendered using installed `pdfkit` `0.17.2` vector rectangles (`doc.rect(...).fill()`), preserving exact ISO module widths and `10`-module quiet zones (no stretched raster bitmaps).
- Minimal encoded payload: only the copy's barcode string (no personal/student data encoded).
- Verified by Vitest (`LibrarianPortalPhase2.test.ts`): returns valid `%PDF-` binary > 1,500 bytes.
- Sample artifact saved at `docs/librarian-portal-v2/phase-2/artifacts/sample-barcodes-A4_3x8.pdf` (when generated via `tsx`).

## Hardware & Scanner Boundary
- Automated **round-trip software decoding** (`encodeCode128B` → `modules` → `decodeCode128B`) verified across 5 representative library identifiers + corrupted-stream rejection (`packages/library/src/barcode/barcode.test.ts`).
- Physical USB/Bluetooth scanner hardware and physical thermal/A4 printing were **NOT TESTED** in this environment (no physical printer or scanner attached).
