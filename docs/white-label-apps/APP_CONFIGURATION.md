# Dynamic App Configuration & Feature Entitlements

## Android Build-Time Injection (`apps/mobile/app.config.ts`)

Generated APKs receive validated public environment configuration:

- `EXPO_PUBLIC_SCHOOL_ID`, `EXPO_PUBLIC_SCHOOL_CODE`, `EXPO_PUBLIC_SCHOOL_NAME`
- `EXPO_PUBLIC_APP_NAME`, `EXPO_PUBLIC_APP_SHORT_NAME`
- `EXPO_PUBLIC_ANDROID_PACKAGE` (`com.arclivolabs.school.<slug>`)
- `EXPO_PUBLIC_APP_VERSION`, `EXPO_PUBLIC_APP_VERSION_CODE`
- `EXPO_PUBLIC_PRIMARY_COLOR`, `EXPO_PUBLIC_SECONDARY_COLOR`, `EXPO_PUBLIC_BACKGROUND_COLOR`
- `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_BRANDED_APP`

No JWT secrets, database credentials, signing passwords, or payment secrets exist in `EXPO_PUBLIC_*`.

## Public Runtime Configuration (`GET /api/v1/mobile/app-config`)

Rate-limited (`60 req / min / IP`), Zod-validated lookup by `schoolId`, `schoolSlug`, or `androidPackage`, returning only public non-sensitive school branding, enabled feature keys, version metadata, and approved start URL when the school and app are active.

## Runtime vs Build-Time Feature Configuration

- Defined in `APPLICATION_FEATURE_CATALOG` (`packages/app-generator/src/types/white-label.ts`).
- Subscription entitlements are checked inside `withPlatformTransaction` using `getSchoolFeatureEntitlements` (`assertSchoolHasWhiteLabelEntitlement` + `filterAllowedAppFeaturesByEntitlements`) on creation and updates.
- Enabling a module in app branding never bypasses server RBAC or subscription permissions.
