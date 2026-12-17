# PDF & Raster Rendering Architecture

Arclivo Student Document Studio drives browser live previews, print sheets, 300-DPI PNG exports, and vector PDF files from a single immutable typed scene graph (`DocumentScene`). This eliminates preview/export divergence by guaranteeing that what the operator sees in the workspace stage matches the generated PDF and PNG files byte-for-layout.

## Shared Scene Graph (`packages/students/src/documents/scene.ts`)

1. **Pure Layout Construction**:
   - `buildIdCardFrontScene(data, design)` & `buildIdCardBackScene(data, design)` construct `DocumentScene` coordinates in physical millimeters (`widthMm`, `heightMm`) with vector rectangles, circles, polygons, Cubic Bezier SVG paths, linear gradients, rounded/circular clip paths, text blocks, embedded image nodes, and QR code matrices (`buildQrMatrix` via `qrcode`).
   - `buildCertificateScene(snapshot, assets)` renders A4/A5/custom certificate layouts from resolved variables without accepting arbitrary HTML or JavaScript.
   - `wrapTextToLines(...)` measures Latin serif/sans and Devanagari script widths cleanly across multi-line long names so text never clips or overflows boundaries.
   - `splitScriptRuns(...)` splits mixed English + Hindi (`U+0900–U+097F` + combining marks) lines into script-appropriate runs.

2. **Three Downstream Backends From One Scene**:
   - **Live Browser SVG (`renderDocumentSceneToSvg`)**: Emits vector SVG in `mm` units (`viewBox="0 0 widthMm heightMm"`). Uses a deterministic FNV-1a scene hash prefix (`s<hash>_`) so sibling SVGs in front/back split views and 10/12-item template galleries never suffer CSS `#id` collisions on `<clipPath>` or `<linearGradient>`.
   - **Vector PDF (`packages/students/src/documents/pdf.ts`)**: Renders primitives onto `PDFDocument` (`pdfkit`) with exact physical PostScript point dimensions (`mmToPt(mm) = mm * (72 / 25.4)`). Registers bundled OFL TrueType font files cleanly into PDFKit using realm-safe `Uint8Array` copies, embeds vector QR rectangles (`doc.rect`), clips/renders student photos cleanly with aspect preservation (`cover` / `contain`), and parses SVG `M/L/C/Q/Z` wave/shield paths natively into vector PDF primitives.
   - **High-Resolution Raster PNG (`renderDocumentSceneToPng`)**: Converts the exact `renderDocumentSceneToSvg` scene via `sharp` at configurable DPI (`300` DPI for CR80 ID cards -> `638 × 1011 px` portrait or `1011 × 638 px` landscape) using an auto-generated `FONTCONFIG_FILE` in `os.tmpdir()` (`ensureSharpFontConfig`) mapping font family aliases to the 18 bundled OFL TTF font files.

## Bundled Offline Typography (`packages/students/src/documents/fonts.ts` & `packages/students/fonts/`)

- Fonts bundled locally inside `packages/students/fonts/` (no external runtime CDN dependency during server-side PDF/PNG synthesis):
  - `Inter` (`400`, `600`, `700`)
  - `DM Sans` (`400`, `600`, `700`)
  - `Manrope` (`400`, `600`, `700`)
  - `Playfair Display` (`400`, `600`, `700`)
  - `Libre Baskerville` (`400`, `700`)
  - `Noto Sans Devanagari` (`400`, `600`, `700`) — Hindi / Devanagari fallback and mixed-script rendering
- Browser studio `@font-face` rules are loaded from `apps/web/src/styles/student-studio-fonts.css`.
