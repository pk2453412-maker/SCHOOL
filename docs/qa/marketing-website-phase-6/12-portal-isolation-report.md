# 12. Portal Isolation & Regression Verification Report

- **Status**: **PASS**

## Git Diff & Untracked Scope Verification
Ran read-only repository isolation verification after final edits:
- `git diff --name-only -- ':(exclude)apps/web/src/app/(marketing)' ':(exclude)apps/web/src/features/marketing' ':(exclude)apps/web/public/marketing' ':(exclude)docs/qa/marketing-website-phase-6'` -> **Empty** (`0` files modified outside marketing + Phase 6 QA docs).
- `git ls-files --others --exclude-standard -- apps/web/src packages ':(exclude)apps/web/src/app/(marketing)' ':(exclude)apps/web/src/features/marketing' ':(exclude)apps/web/public/marketing'` -> **Empty** (`0` untracked source files outside marketing).

## Preserved Protected Systems (Zero Modifications Confirmed)
- All 26 School Portals (`(portal)`), Self-Service portals (`(self-service)`), Platform Admin (`(platform)`), Sales Partner Portal & CRM (`apps/web/src/app/partner`, `src/server/marketing/sales-crm.service.ts`), Auth/Login (`(auth)`), School Websites (`(sites)` & `packages/website-builder`), Android mobile source (`apps/mobile`), PWA manifest (`apps/web/src/app/manifest.webmanifest`), Prisma schema (`packages/database/prisma/schema.prisma`), and global `apps/web/src/app/layout.tsx` / CSS.

## Live Read-Only Browser Regression Check (`/login`)
- Navigated in Chromium to `http://127.0.0.1:3001/login?schoolCode=GVPS001&unrelated=discarded`:
  - HTTP `200`, sanitized URL `http://127.0.0.1:3001/login?schoolCode=GVPS001`.
  - `"School code"` input populated with `"GVPS001"`.
  - `document.querySelector(".marketing-theme")` === `false`.
  - `document.querySelector('nav[aria-label="Primary marketing navigation"]')` === `false`.
  - Note: `(portal)/support` continues to own `/support` uninterrupted after marketing relocated its public page to `/customer-support`.
