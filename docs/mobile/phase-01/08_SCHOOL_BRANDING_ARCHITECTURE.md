# 08 — School Branding Architecture

- **Build-Time Android Identity:** Managed by existing school white-label app generator (`apps/mobile/assets/build/icon.png`, `splash.png`, `EXPO_PUBLIC_ANDROID_PACKAGE`, `EXPO_PUBLIC_APP_NAME`, `EXPO_PUBLIC_BRANDED_APP`). Changing a login logo at runtime does **NOT** modify an installed APK launcher icon.
- **Runtime School Branding:** Loaded via `mobileApi` bootstrap (`school.name`, `school.shortName`, `school.logoUrl`, `school.accentColorHex`, `school.darkAccentColorHex`, `school.defaultLanguage`) and applied by `AppThemeProvider` + `resolveAccessibleBrandAccent()`.
- **Startup Experience:** `BrandedSplash.tsx` matches light/dark native splash colors, runs subtle `0.9 -> 1` opacity/scale entrance, respects reduced motion, and offers offline retry without artificial boot delay.
- **iPhone Safari PWA Identity:** School-specific web manifest, Apple touch icon, theme/background color, standalone start URL — explicitly distinct from a native iOS IPA.
