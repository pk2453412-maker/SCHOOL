# Student Document Studio — QA & Verification Report

## 1. Automated Technical Checks (Run After Final Code Edit)

| Check | Command | Outcome | Notes |
| :--- | :--- | :--- | :--- |
| Database migrations | `pnpm db:status` | **Passed** (exit `0`) | `65` migrations applied; database schema up to date (`127.0.0.1:55432`) |
| Database package TS | `pnpm --filter @arclivo/database typecheck` | **Passed** (exit `0`) | Strict `documentStudio` settings schema verified |
| Students package lint | `pnpm --filter @arclivo/students lint` | **Passed** (exit `0`) | `0` errors, `0` warnings (`MM_TO_PT` warning resolved) |
| Students package TS | `pnpm --filter @arclivo/students typecheck` | **Passed** (exit `0`) | Scene graph, templates, PDF/PNG renderer, and types clean |
| Students unit & rendering | `pnpm exec vitest run packages/students/tests/students-core.test.ts packages/students/tests/document-studio.test.ts` | **Passed** (**10/10** in 2 files) | Exact 300-DPI PNG (`638×1011` / `1011×638`), CR80 PDF points, all 10 ID card presets, all 12 cert presets, variable validation, ZIP bundling |
| Security suite | `pnpm test:security` | **Passed** (**38/38** in 6 files) | Includes `tests/security/student-document-studio-security.test.ts` (**8/8** passed): HTML/JS stripping, PII exclusion, Bonafide & permission/tenant boundary checks |
| Web studio ESLint | Scoped `eslint` across `studio/`, studio services, routes, verify pages, `src/proxy.ts` | **Passed** (exit `0`) | `0` errors, `0` warnings (`useSyncExternalStore` replaced `useEffect` `setState`) |
| Web workspace TS | `pnpm --filter @arclivo/web typecheck` | **Failed outside scope** (exit `2`) | `0` errors in all studio/student files; **2 pre-existing errors** in untouched `src/server/marketing/sales-workspace.test.ts` (lines `402`, `403`) |
| Web production build | `NODE_OPTIONS="--max-old-space-size=8192" pnpm --filter @arclivo/web build` | **Compiled webpack** (`120s`), **stopped on TS** (exit `1`) | Bundle compiled cleanly; Next's internal TypeScript pass hit the same 2 pre-existing errors in `sales-workspace.test.ts` (out of scope) |

## 2. Browser E2E, Responsive & Chrome PDF Viewer Suite

Command: `pnpm exec tsx tests/e2e/student-documents/document-studio.e2e.ts` -> **Passed** (exit `0`, `E2E_DOCUMENT_STUDIO_PASSED`), `0` page errors, `0` 5xx responses:

- **Privacy & Authentication**: Unauthenticated request to `/api/v1/school/students/documents/branding/asset?kind=signature` returned HTTP `401`. Signed in as `SPS-DEMO-001` administrator (`school-admin@sunrise-demo.local`).
- **ID Card Studio (`/portal/students/id-cards`)**:
  - Filtered student directory via Search (`"आर्यन"`) for `DEMO-STD-03` (`आर्यन शर्मा`), loaded prefetched private photo as `data:image` inside live SVG preview alongside school branding logo.
  - Opened 10-template live-rendered gallery modal and switched to `Modern Cobalt`.
  - Toggled `A4 Sheet` layout preview and restored `Front + Back` split canvas.
  - Verified sample API exports returning `%PDF-` magic header and PNG signature bytes.
  - Issued official ID card through studio UI (`IDC-2026-0006` recorded in register), tested dark and light studio UI modes.
- **Certificate Studio (`/portal/students/certificates`)**:
  - Selected `DEMO-STD-01` (`Om Roy`), opened 12-template live gallery, inserted `{{student.fullName}}` token into body editor with immediate SVG preview update.
  - Issued official Bonafide Certificate (`CERT-2026-0005` recorded with `ISSUED` status) through UI.
  - Verified Bonafide workflow rejects withdrawn student `DEMO-STD-06` (`Neha Kulkarni`): `"Bonafide Certificate requires an active enrollment record in this session."`
- **Public QR Verification Routes**:
  - `/verify/id-card?sample=1` displayed `SAMPLE PREVIEW`.
  - Live issued certificate URL (`/verify/certificate?ref=CRT_C372A9563196&t=...`) displayed `VALID`, `CERT-2026-0005`, `Sunrise Public School`, `Om Roy`, ISO issue date `2026-12-17`, and zero restricted personal data.
  - Tampered/unknown link (`/verify/certificate?ref=INVALID_REF&t=badtoken`) displayed `NOT_FOUND`.
- **Responsive Viewport Matrix (`scrollWidth <= innerWidth`)**:
  - **ID Cards**: `320px` (window min-clamped `442=442`), `390px` (`442=442`), `768px` (`753<=768`), `1024px` (`1009<=1024`), `1440px` (`1425<=1440`), `1920px` (`1905<=1920`).
  - **Certificates**: `320px` (window min-clamped `419=419`), `390px` (`420=420`), `768px` (`753<=768`), `1024px` (`1009<=1024`), `1440px` (`1425<=1440`), `1920px` (`1905<=1920`).
- **Chrome Native PDF Viewer Visual Inspection**:
  - Rendered and inspected [`pdf-render-id-01.png`](file:///c:/Users/i-Windows/Documents/BOT/docs/student-documents/screenshots/after/pdf-render-id-01.png), [`pdf-render-a4-sheet.png`](file:///c:/Users/i-Windows/Documents/BOT/docs/student-documents/screenshots/after/pdf-render-a4-sheet.png) (confirming 3×3 portrait physical sizing, crop marks, and mirrored duplex columns), and [`pdf-render-bonafide.png`](file:///c:/Users/i-Windows/Documents/BOT/docs/student-documents/screenshots/after/pdf-render-bonafide.png) (Hindi + English vector certificate layout).

## 3. Defects Discovered & Fixed During QA

1. **React Hydration Mismatch on ID Card Back QR (`studio-secondary-preview`)**: Fixed SSR/client `window.location.origin` divergence by adopting `useSyncExternalStore` in both client studios (`StudentIdCardStudioClient.tsx`, `StudentCertificateStudioClient.tsx`), eliminating hydration warnings and React 19 `set-state-in-effect` lint errors.
2. **Student Search Visibility on Large Tenant Directories (Devanagari Sort Position)**: Raised filtered studio display cap from `150` to `600` rows with explicit `data-testid` hooks so alphabetical UTF-8 ordering past row 150 (`आर्यन शर्मा`) remained accessible alongside live search.
3. **SVG `<clipPath>` & `<linearGradient>` DOM Collisions + Async Photo Flicker**: Scoped SVG `<defs>` IDs with deterministic FNV-1a scene hashing inside `renderDocumentSceneToSvg` and added client memory caching (`photoDataCache`) for private student photo `data:` URIs.
4. **Raw SQL `NOT NULL` `"updated_at"` Constraint Violation**: Added `CURRENT_TIMESTAMP` `"updated_at"` values to raw `file_assets` and `student_certificates` inserts in `student-document-studio.service.ts`, plus SQL `SAVEPOINT` isolation per student in bulk transactions.
5. **Document Number Series Alignment & Collision Prevention**: Aligned studio numbering keys (`STU_IDC_<year>`, `STU_CERT_<year>`) with existing ERP series via `allocateUniqueDocumentNumber()` checking existing table keys before commitment.
6. **Public Verification Date Formatting**: Added `formatIsoDate()` in `student-docs-cards-certs.service.ts` after visual inspection caught `"Thu Dec 17"` JS `Date.toString()` truncation instead of ISO `"2026-12-17"` on `/verify/certificate` and `/verify/id-card`.
7. **Unused TypeScript/ESLint Imports**: Resolved unused `MM_TO_PT`, `getPrismaClient`, `idCardGenerateSchema`, `assertBranchAuthorized`, and destructured `_ignored` route warnings.
