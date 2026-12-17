# ID Card Design System

Arclivo Student ID Card Design Studio (`http://localhost:3000/portal/students/id-cards`) uses a physical millimeter-native scene graph (`DocumentScene` in `packages/students/src/documents/scene.ts`) so the live browser SVG preview, CR80 vector PDF export, 300-DPI PNG raster export, and A4 bulk print sheets share identical proportions and typography.

## Physical Dimensions & DPI Standards

| Specification | Portrait CR80 / ID-1 | Landscape CR80 / ID-1 | Custom Dimensions |
| :--- | :--- | :--- | :--- |
| Physical Width | `53.98 mm` | `85.60 mm` | Configurable (`45–140 mm`) |
| Physical Height | `85.60 mm` | `53.98 mm` | Configurable (`45–140 mm`) |
| PDF Point Size | `153.01 × 242.65 pt` | `242.65 × 153.01 pt` | `mm * (72 / 25.4)` |
| 300-DPI PNG Size | `638 × 1011 px` | `1011 × 638 px` | `Math.round(mm * dpi / 25.4)` |

## Three-Panel Studio Architecture

- **Left Panel (`Data & Templates`)**: Quick template switcher (10 presets + saved school templates), Front/Back/Both side mode, Portrait/Landscape orientation, Academic Session, Valid Until date, searchable & filterable student selector (Branch, Class, Section, Lifecycle Status, Photo availability), and per-field privacy-safe visibility toggles.
- **Center Canvas**: True millimeter-proportioned SVG stage with `Front`, `Back`, `Front + Back`, and `A4 Sheet` modes, `Student Data` vs `Sample` preview switcher, Undo/Redo stack (up to 25 design revisions), Reset to Preset, Zoom (`Zoom In`, `Zoom Out`, `Fit`, `1:1`), Fullscreen modal preview, Sample Downloads, and Official Issuance actions.
- **Right Inspector (`Design & Print Sheet`)**:
  - **Style**: School palette tokens (`primaryColorHex`, `secondaryColorHex`, `accentColorHex`, `backgroundColorHex`, `textColorHex`, `mutedTextColorHex`), curated typography presets (`Inter`, `DM Sans`, `Manrope`, `Playfair Display`, `Libre Baskerville`, plus automatic `Noto Sans Devanagari` Hindi fallback), Font Weight, Alignment, Font Scale, Spacing Scale, Border Style (`none`, `thin`, `rounded`, `double`, `accent-bar`), Decorative Vectors toggle, Custom Header/Back Instructions/Validity Labels, Save Custom School Template (`version` tracked), and `Branding & Signature` dialog trigger.
  - **Photo / QR**: Photo frame shape (`circle`, `square`, `rounded`, `rect`), placement (`center`, `left`, `right`), zoom (`1.0x–2.2x`), X/Y pan offsets, neutral missing-photo placeholder indicator, Signature placement, and QR inclusion/placement (`front-bottom-right` vs `back-bottom-right`).
  - **Sheet**: A4 Portrait/Landscape paper size, configurable margins (mm), card spacing gaps (mm), edge bleed (mm), crop marks toggle, and Front-and-Back / Front-Only / Back-Only duplex mode.

## Privacy & Asset Safeguards

- Allowed card fields (`idCardVisibleFields`) are strictly scoped to approved academic fields: `photo`, `admissionNumber`, `rollNumber`, `classSection`, `academicSession`, `branchName`, `validity`, `schoolContact`, `signature`, and `qrCode`.
- Sensitive attributes (Aadhaar numbers, medical flags, guardian telephone numbers, home residential addresses) are never placed onto ID cards or into unauthenticated QR payloads.
- Student photos and principal signatures reside under `PRIVATE` storage (`file_assets` + `storage/private/...`) and are loaded in-studio through permission-checked endpoints with client-side memory caching (`photoDataCache`) so re-renders never flicker.
- Portal Light and Dark themes style only the studio workspace chrome (`StudioWorkspaceShell`); generated documents remain isolated to their designed print color tokens.
