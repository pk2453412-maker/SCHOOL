# 06 — ISBN, Accession, and Barcode System

## ISBN Handling
- Existing `normalizeIsbn`, `isValidIsbn10`, `isValidIsbn13`, `isValidIsbn` in `packages/library/src/catalog/index.ts` reused.
- ISBN identifies a publication/edition, **not** a physical copy. Multiple copies share one edition/ISBN; books without ISBN remain supported.

## Accession Numbering
- `formatAccessionNumber(pattern, sequence, { prefix, year })` supports `{PREFIX}`, `{YEAR}`, and `{SEQ:N}` (zero-padded 1–10 digits).
- `nextCopyIdentifiers()` inside `library-phase2.service.ts` checks both `(schoolId, libraryId, accessionNumber)` and `(schoolId, barcode)` uniqueness before allocation inside the transaction — never renumbering or reusing historical identifiers.

## ISO/IEC 15417 Code 128B Barcode Engine
- Pure TypeScript encoder + round-trip decoder implemented in `packages/library/src/barcode/index.ts` (zero external dependencies).
- Exports: `encodeCode128B`, `decodeCode128B`, `getCode128Bars`, `isEncodableCode128B`, `BARCODE_LABEL_PRESETS`.
- Shared across:
  1. Live SVG preview (`Code128BarcodeSvg.tsx`).
  2. Server vector PDF sticker sheets (`library-barcode-pdf.service.ts` using installed `pdfkit` `0.17.2`).
  3. Unit test round-trip verification (`packages/library/src/barcode/barcode.test.ts`).
- Mobile-ready lookup contract: `GET /api/v1/school/library/copies/lookup?code=...` resolves by barcode or accession number (case-insensitive) and returns copy status + active loan context.
