# A4 Print Sheet & Physical Print Layout Guide

Arclivo Student ID Card Studio includes physical millimeter print imposition (`packages/students/src/documents/print-sheet.ts` + `pdf.ts`) so schools can print production CR80 sheets on standard laser or duplex ID-card printers without manual desktop publishing.

## 1. Zero-Shrinkage Physical Imposition (`calculatePrintSheetGrid`)

Cards are **never scaled down** below their configured physical dimensions (`85.60 × 53.98 mm` landscape or `53.98 × 85.60 mm` portrait) to squeeze extra slots onto a sheet. Instead, grid capacity is derived mathematically from the printable area:

```text
printableWidthMm  = sheetWidthMm  - marginLeftMm - marginRightMm
printableHeightMm = sheetHeightMm - marginTopMm  - marginBottomMm
cellWidthMm       = cardWidthMm   + 2 * bleedMm
cellHeightMm      = cardHeightMm  + 2 * bleedMm
cols = max(1, floor((printableWidthMm  + gapXMm) / (cellWidthMm  + gapXMm)))
rows = max(1, floor((printableHeightMm + gapYMm) / (cellHeightMm + gapYMm)))
```

### Standard CR80 Capacities on A4 Paper (`210 × 297 mm`)

| Card Orientation | Paper Format | Default Margins & Gaps | Calculated Fit | Cards per Sheet |
| :--- | :--- | :--- | :--- | :--- |
| Portrait (`53.98 × 85.60 mm`) | `A4_PORTRAIT` (`210 × 297 mm`) | `10 mm` margins, `6 mm` gap | `3 cols × 3 rows` | **9 cards** |
| Landscape (`85.60 × 53.98 mm`) | `A4_PORTRAIT` (`210 × 297 mm`) | `10 mm` margins, `6 mm` gap | `2 cols × 4 rows` | **8 cards** |
| Landscape (`85.60 × 53.98 mm`) | `A4_LANDSCAPE` (`297 × 210 mm`) | `10 mm` margins, `6 mm` gap | `3 cols × 3 rows` | **9 cards** |

## 2. Duplex Mirroring & Crop Marks

- **Crop Marks (`cropMarks: true`)**: Renders hairline outer registration ticks aligned strictly to the exact cut boundary (inside bleed margin when `bleedMm > 0`) for rotary trimmers and guillotines.
- **Double-Sided Duplex Printing (`sideMode: "FRONT_AND_BACK"`)**:
  - Generates paired multi-page PDFs (Front Sheet page immediately followed by matching Back Sheet page).
  - Mirrors horizontal column indices on back pages (`colMirror = cols - 1 - col`) so front slot `(row, col)` aligns accurately behind back slot `(row, cols - 1 - col)` when printed duplex with long-edge flip.
- **Sheet Inspection & Footer Instructions**: Each sheet prints a non-intrusive registration footer noting side (`FRONT` / `BACK`), matrix fit, physical mm size, and duplex edge guidance.
