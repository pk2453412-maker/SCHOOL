# Phase 26 — Platform Admin Website UI & Responsive Audit

**Scope:** `apps/web/src/features/platform/platform-app-shell.tsx`, `platform-shell.css`, `platform-navigation.ts`, `platform-directory-table.tsx`, `school-control-navigation.tsx`, `apps/web/src/app/(platform)/admin/**`, and `apps/web/src/features/mobile-admin/SchoolAppPrintMaterialsPanel.tsx`.

---

## 1. Platform Scope Classification

- **Primary Surface (Website):** **PASS** — All 167 `/admin/*` pages and 2 `/platform/*` pages render inside `PlatformAppShell` (`company-shell`) as a responsive Web workspace with collapsible desktop sidebar (`72px` collapsed / `256px` expanded via `localStorage`) and mobile `<Sheet side="left">` navigation drawer (`lg:hidden`).
- **PWA / Android App for Platform Admin:** **NOT APPLICABLE** — Confirmed via `PlatformAppShell`: `partner={false}` intentionally omits `PartnerInstall` PWA prompt and the bottom 5-tab mobile nav bar; the repository architecture targets Web browsers (desktop and responsive mobile widths) for Platform Admin.

---

## 2. Responsive Layout, Overflow & Accessibility Checks

| Component / Route | Desktop (`1440px`) | Mobile (`360px`) | Notes & Findings |
| :--- | :--- | :--- | :--- |
| **`PlatformAppShell` (`platform-app-shell.tsx`)** | Collapsible sidebar + sticky `h-16` header + `Search`, `Quick Create`, `Notifications`, `ThemeToggle`, account menu | Drawer button (`Menu`, `aria-label="Open navigation"`), `flex-wrap` header, `min-h-dvh`, `focus-visible` outlines | Verified in `phase26-platform-admin-web.test.tsx` (`360px` & `1440px`); Admin renders `Company Admin` without Sales Partner mobile bar |
| **Dashboard (`(platform)/admin/page.tsx`)** | `xl:grid-cols-4` metrics, `xl:grid-cols-2` charts, `xl:grid-cols-[2fr_1fr]` recent schools + Action Center | `grid` / `sm:grid-cols-2` stacking, chart accessible `<details>View data table</details>`, `overflow-x-auto` table wrapper | **Fixed `P26-BUG-04`:** `"Active sales partners"` metric card now routes directly to `/admin/sales/partners` |
| **Schools Directory (`(platform)/admin/schools/page.tsx`)** | `xl:grid-cols-6` filters, sticky header table (`overflow-x-auto`), batch review checkboxes | Stacked filter controls (`min-w-48 flex-1`), horizontal table container (`overflow-x-auto`) prevents page overflow | All per-school links (`/profile`, `/accounts`, `/branches`, `/subscription`, `/modules`, `/activity`, `/lifecycle`) match `[section]` routes |
| **School Control Tabs (`school-control-navigation.tsx`)** | Horizontal section bar across 20 sections | `flex max-w-full gap-1 overflow-x-auto` scrollable tab rail | Preserves touch/scroll without viewport overflow |
| **Navigation Integrity (`platform-navigation.ts`)** | `8` navigation sections + `12` Quick Create items dynamically filtered by `filterNavigationByPermissions` | Same permission-filtered tree inside `<Sheet>` drawer | **100% route match:** Every static and dynamic route (`/admin/system/[section]`, `/admin/billing/workflows/[operation]`, `/admin/create/[kind]`) verified on disk |
| **QR & Posters Panel (`SchoolAppPrintMaterialsPanel.tsx`)** | 2-column preview (`lg:grid-cols-[1fr_18rem]`) with PNG/SVG/A4 PDF actions | Single-column stack on mobile | **Fixed `P26-BUG-04`:** Removed leftover internal phrase `"QR decoding validation is reserved for Phase 10."` |
| **Billing & Partner Finance (`admin/billing/*`, `commissions`, `finance`)** | Responsive cards (`sm:grid-cols-2 xl:grid-cols-4`), `overflow-x-auto` tables (`min-w-[620px]` / `min-w-[34rem]`) | Vertical stacking, no clipped inputs (`flex-wrap`, `w-full`) | **Fixed `P26-BUG-03`:** Added SSR `<AccessDeniedState />` permission guards on `/admin/commissions*`, `/admin/withdrawals`, `/admin/payouts/batches` |

---

## 3. Live Visual Browser Execution Note

- Static DOM/SSR & responsive layout class verification (`phase26-platform-admin-web.test.tsx` + `pnpm qa:responsive:check`) **PASSED**.
- Live browser visual inspection against a running PostgreSQL-backed Next.js server remains **BLOCKED** due to local PostgreSQL unavailability (`127.0.0.1:55432` closed).
