# School Website Download Portal Guide

## Implemented Routes
- `/download-app` — Primary school-branded download page (Android APK + iPhone Safari PWA + desktop QR code).
- `/download-app/android` — Bilingual (English / Hindi) Android installation steps (never instructs disabling Play Protect).
- `/download-app/iphone` — Bilingual (English / Hindi) iPhone Safari Add to Home Screen instructions.
- `GET /api/v1/public/school-app/android/download` — Verified APK streaming with `Range`/`Accept-Ranges`, `ETag`, `X-Artifact-SHA256`, rate limiting, and SHA-256 verification via `openVerifiedApk()`.
- `GET /api/v1/public/school-app/qr` — PNG QR code pointing to `https://<verified-hostname>/download-app`.

## Phase 7 Enhancement
- `SchoolAppDownloadPage.tsx` and `mobile-app-distribution.service.ts` now surface `androidPublishedAt`, `androidReleaseNotes`, `iphonePublishedAt`, and `iphoneReleaseNotes` for published releases alongside version and download size.

## Verified Tests
- `apps/web/src/features/mobile-app-management/phase2-distribution.test.ts` (4/4 PASS)
- `apps/web/src/features/mobile-app-management/android-download.test.ts` (2/2 PASS)
- `apps/web/src/features/mobile-app-management/installation-poster.test.ts` (1/1 PASS — A4 PDF with embedded QR)
- `apps/web/src/server/white-label/mobile-apps.service.test.ts` (4/4 PASS — 3-school isolation)
