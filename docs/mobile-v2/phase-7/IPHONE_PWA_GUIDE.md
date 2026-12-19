# iPhone Installable PWA Deployment Guide

## Overview
Because Apple App Store distribution requires per-school developer accounts, Arclivo School Cloud delivers school-specific iPhone access as an installable Progressive Web App (PWA) served from each school's verified HTTPS origin.

## Technical Implementation Verified
- **Per-school manifest:** `GET /app/[schoolSlug]/manifest.webmanifest` returns `Content-Type: application/manifest+json`, `Cache-Control: no-store`, `Vary: Host`.
- **Per-school isolated service worker:** `GET /app/[schoolSlug]/service-worker` uses `generateSchoolServiceWorkerScript()` in [manifest.ts](file:///C:/Users/i-Windows/Documents/BOT/packages/app-generator/src/pwa/manifest.ts):
  - Scoped cache prefix: `arclivo-pwa-<schoolSlug>-v<assetVersion>` with `CLEAR_SCHOOL_CACHE` message handler for logout cleanup.
  - Excludes sensitive routes from Cache Storage: `/api/`, `/portal/`, `/admin/`, `/school/`, `/login`, `/activate`, `/forgot-password`, `/logout`, `/verify-email`.
  - **Phase 7 update:** Added `push` and `notificationclick` listeners with same-origin relative URL validation (`startsWith("/") && !startsWith("//")`) for iPhone Home Screen Web Push notifications.
- **Public download page:** `/download-app` and `/download-app/iphone` show bilingual (English / Hindi) Safari instructions and release date/notes when published.

## Installation Steps for iOS Safari
1. Open **Safari** on the iPhone and navigate to `https://<school-domain>/download-app`.
2. Tap the **Share** button in Safari's toolbar.
3. Select **Add to Home Screen**.
4. Confirm the school application name and icon (and enable **Open as Web App** if offered).
5. Tap **Add**.
6. Launch the app from the Home Screen and sign in with your school-issued account.

## Verification Status
- Unit tests (`packages/app-generator/src/white-label-phase2.test.ts` and `apps/web/src/features/mobile-app-management/phase2-distribution.test.ts`): **PASS**.
- Physical iPhone Safari installation & Web Push delivery: **NOT VERIFIED** (requires physical iPhone hardware and production HTTPS/VAPID setup).
