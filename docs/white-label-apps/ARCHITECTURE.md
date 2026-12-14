# White-Label School App Generator — Architecture

## 1. Core Architectural Principle

**Arclivo School Cloud** generates school-branded Android APK applications and school-isolated installable iPhone PWAs from **one master monorepo codebase**:

- **Common Master Sources:** `apps/mobile` (React Native / Expo / Expo Router) and `apps/web` (Next.js App Router).
- **Zero Per-School Source Copies:** No per-school Git branches, no per-school backend deployments, and no separate databases.
- **Single Multi-Tenant Backend & Database:** All white-label applications authenticate against the central API (`api.school.arclivolabs.com` / configurable) backed by PostgreSQL + Row-Level Security (`FORCE ROW LEVEL SECURITY`).

## 2. Database Model Layer (15 Phase 1 Models)

Located in `packages/database/prisma/schema.prisma` (migration `20270405000100_white_label_school_applications`):

- `SchoolApplication` (`id`, `schoolId`, `slug`, `status`, `masterSourceVersion`)
- `SchoolApplicationBranding` (colors, dark mode, support contacts, logo/icon/splash storage keys, `brandingVersion`)
- `SchoolApplicationConfiguration` (semantic version, increasing `androidVersionCode`, `apiBaseUrl`, `approvedStartUrl`, `configurationRevision`, immutable `configurationSnapshot`)
- `SchoolApplicationFeature` (per-module toggle checked against `FeatureDefinition` / `SchoolSubscription`)
- `ApplicationIdentifier` (globally unique `com.arclivolabs.school.<slug>` & `/app/<slug>/` reservation)
- `ApplicationVersion` (immutable per-version snapshot history)
- `AndroidSigningKeyReference` (vault pointer + SHA-256 certificate fingerprint — zero raw secrets stored)
- `AndroidBuild` & `AndroidBuildArtifact` (state machine + size/SHA-256/fingerprint metadata)
- `PWAManifestConfiguration` & `PWAGeneratedAsset`
- `ApplicationBuildJob`, `ApplicationBuildLog`, `ApplicationPreview`, `ApplicationAuditEvent`

## 3. Isolated Storage Layout

Managed via `packages/app-generator/src/storage/paths.ts` using UUID + relative traversal guards:

```text
storage/
├── app-assets/<schoolId>/<applicationId>/
├── app-builds/
├── app-artifacts/<schoolId>/android/<buildId>/
└── temporary-builds/<buildId>/
```

Signing keystores live separately under `$MOBILE_SIGNING_ROOT/<applicationId>/release.keystore` outside artifact downloads.

## 4. API & RBAC Layer

- Service core: `apps/web/src/server/white-label/mobile-apps.service.ts`
- All 12 `platform.mobile_apps.*` permissions enforced server-side inside PostgreSQL transactions via `authorizePlatformPermissionInTransaction`.
- Signing key management (`manage_signing`) and APK artifact download (`download_artifacts`) strictly require their exact dedicated permissions.
