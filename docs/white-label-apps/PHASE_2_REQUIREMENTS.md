# Phase 2 Requirements Hand-Off Summary

White-label **Phase 1 of 2** establishes:

1. One master mobile & PWA codebase (`apps/mobile`, `apps/web`) producing school-scoped configurations, assets, manifests, and isolated Android build workspaces.
2. Versioned `ApplicationVersion` snapshots, unique `com.arclivolabs.school.<slug>` package IDs, persistent signing key fingerprints (`AndroidSigningKeyReference`), and immutable `AndroidBuildArtifact` records under private storage (`storage/app-artifacts/<schoolId>/android/<buildId>/`).
3. Super Admin lifecycle endpoints, build queue, sanitized build logs, and `platform.mobile_apps.*` RBAC separation.

Phase 2 distribution extensions build on top of these Phase 1 artifacts without replacing them:

- Controlled public download experiences (`SchoolApplicationRelease`, `ApplicationDistributionConfiguration`) gated on verified school domains, release approvals, and APK checksum/signature integrity.
- Authenticated in-app Android update version checks (`versionCode` progression), bulk rollout scheduling, QR download posters, and anonymized download telemetry.

Do not expose Phase 1 private `AndroidSigningKeyReference` secrets or unapproved draft APKs directly to public endpoints during Phase 2 rollout workflows.
