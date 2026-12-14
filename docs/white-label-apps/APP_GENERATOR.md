# @arclivo/app-generator Package Specification

## Module Structure

Located in `packages/app-generator/src/`:

- `types/white-label.ts` — Feature catalog (`APPLICATION_FEATURE_CATALOG` separating `RUNTIME` vs `BUILD_AND_RUNTIME` toggles), build state machine enums, contrast result contracts, preflight types.
- `configuration/school-app-config.ts` — `schoolAppConfigSchema` strict validation for build inputs.
- `branding/branding.ts` — WCAG contrast calculator (`calculateContrastRatio`, `evaluateBrandingContrast`, `contrastTextColor`).
- `assets/image-assets.ts` — Pure Node `node:zlib` PNG generator (`renderBrandedPng`, `generateAndStoreSchoolBrandAssets`) creating 192px/512px/180px-apple-touch/96px-monochrome/adaptive/splash PNGs, plus magic-byte image validation (`validateUploadedImageBuffer`, `inspectImageDimensions`).
- `android/app-config.ts` & `android/apk-integrity.ts` — Namespace-locked `generateAndroidPackageId`, Expo env injector (`generateExpoConfigEnvironment`), and SHA-256 + byte-size + realpath APK verification (`openVerifiedApk`).
- `pwa/manifest.ts` — Dynamic `generatePwaManifest` and isolated per-school `generateSchoolServiceWorkerScript`.
- `builds/build-engine.ts` — State transition verifier (`canTransitionBuildState`), secret-scrubbing log sanitizer (`sanitizeBuildLogMessage`), and `runAndroidBuildPreflight`.
- `signing/keystore.ts` — Non-secret keystore identity generator (`generateProvisionedSigningReference`), parameterized `buildKeytoolGenArgs` & `buildApksignerVerifyArgs` (zero shell interpolation), and `timingSafeEqual` certificate matcher.
- `storage/paths.ts` — Path-traversal-safe storage root resolvers (`app-assets`, `app-builds`, `app-artifacts`, `temporary-builds`, isolated signing root).
- `services/preview-builder.ts` — Demonstration UI card builder across Android / iPhone PWA, Light / Dark themes, and Login / Student / Parent / Teacher / Employee roles.
- `repositories/white-label-repo.ts` — Canonical key-sorted SHA-256 snapshot hashing (`computeConfigurationSnapshotHash`) and `filterAllowedAppFeaturesByEntitlements`.
- `validation/schemas.ts` — Strict Zod schemas blocking markup/script injection in names, descriptions, colors, and asset keys.
