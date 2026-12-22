# 07 — Build, Bundle & Device Verification Status

Honest separation of build artifacts vs runtime device targets:

| Target | Status | Evidence / Reason |
| --- | --- | --- |
| Mobile TypeScript (`tsc --noEmit`) | **PASS** | 0 errors |
| Mobile ESLint (Accountant scope) | **PASS** | 0 errors, 0 warnings |
| Android Hermes JS Bundle (`export:android`) | **PASS** | `dist/android/_expo/static/js/android/entry-c8085256b446c4f780f3441917bf42d3.hbc` (7.4 MB, 3368 modules, 28 assets including branded `icon.png` 58KB & `splash.png` 27KB) |
| Debug Android APK (Gradle) | **NOT TESTED** | Host free RAM `2.74 GB` — Gradle build deferred to avoid OOM |
| Signed Release Android APK / AAB | **NOT TESTED** | Release signing keystore & CI runner not used in this session |
| Android Emulator | **NOT TESTED** | Not started (RAM constraint) |
| Physical Android Device | **NOT TESTED** | No physical handset attached |
| WebKit / iPhone Safari PWA | **NOT TESTED** | No real iPhone attached |
| Physical Camera QR / Bill Scan | **NOT TESTED** | Code path wired (`/(shared)/scanner` → `Open Fee Ledger`); camera hardware untested |
| Physical Receipt Printer (A4 / 80mm thermal) | **NOT TESTED** | Backend PDF generator verified via `@arclivo/finance` unit test; no printer attached |
| Live Payment Gateway (Razorpay/Cashfree) | **NOT TESTED** | Strictly disabled in QA (`FINANCE_GATEWAY_MODE=disabled`); zero real charges |
| Full `apps/web` `next build --webpack` / `tsc --noEmit` | **BLOCKED (RAM)** | Previously exceeded Node 4 GB default heap on this host |

## White-Label Constraint Preserved
- **NO separate Accountant APK created.**
- Existing school branding assets (`assets/build/icon.png`, `assets/build/splash.png`), package identity, and `BrandedSplash` remain intact.
