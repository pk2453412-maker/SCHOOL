# 10 — Platform Capability Matrix

See `apps/mobile/src/features/workspace/platform-capabilities.ts` (`detectMobilePlatformCapabilities()`).

- **Android APK:** Native camera, QR/barcode scanner, native filesystem PDF download, share, print, GPS + permission-gated background GPS, Expo/FCM push, AsyncStorage/SecureStore, build-time APK icon & name.
- **iPhone Safari PWA:** Web Media Stream / manual code fallback, browser PDF download, Web Share where supported, `window.print()`, foreground Web Geolocation (no background GPS on iOS Safari), limited Web Push, limited browser storage, Web Manifest + Apple Touch Icon.
- **Browser Emulation vs Physical Devices:** Never equate jsdom/browser tests with physical Android or iPhone Safari PWA installation verification.
