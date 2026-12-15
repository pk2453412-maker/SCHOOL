# Arclivo School Cloud — Improvement Phase 2 Report

**Status:** Implemented and Verified Locally (Public Interactive Exploration Suite)  
**Scope:** Public Marketing Studio, Isolated ERP Sandbox, Free School Tools, Product Compare, Global Search, Product Assistant, and Bilingual English/Hindi Support  
**Sales CRM Exclusion:** Strictly Preserved (`sales-crm.service.ts`, sales pipelines, lead assignments, and quotations untouched)

---

## 1. Interactive Capabilities Implemented

### 1.1 Personalized School Studio (`/studio`, `/studio/website`, `/studio/mobile-app`)
- **Shared Typography & Identity State (`SchoolStudioConfig`):** Visitors configure fictional school name, short name, tagline, school type, palette colors, typography preset, template selection, and temporary raster logos (`PNG`, `JPEG`, `WebP`) with client object-URL validation and automatic cleanup.
- **Safety Boundaries:** Blocks unsanitized `.svg`, spoofed headers/extensions, and does not trigger real APK compilation, app signing, or tenant publication from anonymous studio sessions.
- **Responsive Website Preview:** Renders `@arclivo/website-builder` (`WebsiteRenderer`) inside isolated viewport frames (`Desktop`, `Laptop`, `Tablet`, `Mobile`).
- **Coordinated Mobile Previews:** Uses `@arclivo/app-generator/services` across 10 inspectable screens (`Splash`, `Login`, `Student`, `Parent`, `Teacher`, `Attendance`, `Homework`, `Fees`, `Announcements`, `Published Results`), maintaining strict honesty between Android school-signed APK architecture preview and Safari iPhone `Add to Home Screen` PWA installation (no fake `.ipa` files or App Store badges).
- **Preview Export:** Downloads rendered concept preview imagery explicitly watermarked as non-production concept artwork.

### 1.2 Isolated Live Role-Based ERP Demo (`/demo/school`, `/api/v1/public/demo/status`)
- **Synthetic Institution:** Operates on fictional `Arclivo Demo Academy` (`ADA-DEMO-01`) fixtures in isolated browser session memory with per-visitor reset support.
- **7 Scoped Roles:** School Administrator, Principal, Teacher, Student, Parent/Guardian, Accountant, and Employee — with `SUPER_ADMIN` explicitly blocked from public access.
- **Enforced Demonstration Rules:** Preserves teacher class/attendance `Unmarked` state honesty, hides unpublished exam results from student/parent scopes, restricts guardian views to linked student records, and disables all external emails, SMS, WhatsApp messages, live payments, and build triggers.

### 1.3 Guided Product Tour (`/tour`)
- Interactive 10-chapter architectural tour spanning School Administration, Academics, Attendance, Fees & Finance, LMS, School Website, Mobile Applications, Automation, Analytics, and Role-Based Access, paired with curated leadership/teacher/parent filters.

### 1.4 Free School Management Tools (`/tools/*`, Zero Mandatory Email Gate)
- **Digital Readiness Assessment (`/tools/readiness`):** 22 practical questions across 10 campus departments using deterministic scoring (`Not Implemented = 0`, `Partially Implemented = 1`, `Fully Implemented = 2`, `Not Applicable = excluded from denominator`), normalized cleanly to `0–100` with downloadable self-assessment reports (explicitly labeled non-certified).
- **School Fee Collection Calculator (`/tools/fee-calculator`):** Integer minor-unit (`BigInt` paise) fee arithmetic modeling gross fees, concessions, net receivables, expected collections, and outstanding balances as illustrative calculations.
- **Software Cost Estimator (`/tools/software-cost`):** Evaluates scale and modules against `getPublicPublishedPlans()`. Returns honest unavailable-catalog notices without fabricating prices or currency discounts when commercial plan records are inactive.
- **ERP Selection Guide (`/tools/erp-selector`):** Deterministic rules categorizing supported capabilities into Essential, Recommended, and Optional sets while keeping Preview modules transparently badged.
- **Website Hygiene Audit (`/tools/website-audit`, `/api/v1/public/tools/website-audit`):** Enforces SSRF protection (`ssrf-guard.ts` blocking localhost, loopback, link-local, cloud metadata `169.254.169.254`, internal IPv4/IPv6 ranges, embedded credentials, non-standard ports, and redirect hops) alongside HTTPS, viewport, metadata, heading structure, image `alt`, and same-origin link checks.

### 1.5 Product Comparison (`/compare`), Search, Assistant & Localization
- **Architectural Comparison (`/compare`):** Compares Manual Processes, Fragmented Point Tools, and Connected Campus using actual availability statuses (`AVAILABLE`, `PREVIEW`, `PLANNED`, `UNAVAILABLE`) with difference-only filtering and search.
- **Universal Public Search (`Ctrl+K` / `Cmd+K`):** Bilingual (`EN`/`HI`) search modal powered by `buildPublicMarketingSearchIndex()` with Levenshtein typo tolerance and strict exclusion of `DRAFT` documents and private prefixes (`/admin`, `/portal`, `/api`, `/sales`).
- **Product Assistant Widget (`ProductAssistantWidget`):** Read-only search-grounded public guide (`SEARCH_GROUNDED_GUIDE` badge displayed transparently because no external LLM provider is active) blocking prompt injection and rejecting lead collection.
- **Hindi & English Localization:** `MarketingLocaleProvider` paired with `Noto_Sans_Devanagari` (`--font-marketing-devanagari`), locale toggle button updating `document.documentElement.lang` (`"en" | "hi"`), and translated primary studio/homepage/demo/tools headers with explicit English-only disclosure on unratified legal agreements (`LegalLanguageNotice`).

---

## 2. Verification Summary

- Verified via `apps/web/src/features/marketing/tests/improvement-phase2-engines.test.ts` (10 tests), `improvement-phase2-ui.test.tsx` (6 tests), and `website-audit.service.test.ts` (3 tests) inside the full green 10-file / 72-test marketing Vitest run, plus live Chrome QA across `/studio`, `/studio/mobile-app`, `/demo/school`, `/tools/readiness`, and EN/HI homepage toggles.
