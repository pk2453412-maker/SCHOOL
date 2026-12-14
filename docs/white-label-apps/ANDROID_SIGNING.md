# Android APK Signing Architecture

## Key Governance

- Every `SchoolApplication` has a dedicated signing identity (`AndroidSigningKeyReference`), never shared across schools.
- Private keystores (`release.keystore` PKCS12 RSA-4096) are generated and stored on the isolated build runner under `$MOBILE_SIGNING_ROOT/<applicationId>/release.keystore` with permissions `0400` (`infrastructure/mobile-build/android/keystore-gen.sh`).
- **Zero Secret Exposure:** PostgreSQL stores ONLY:
  - `provider` (`LOCAL_VPS` or `HSM_REFERENCE`)
  - `encryptedSecretKeyRef` vault URI
  - `certificateFingerprint` (`95`-character SHA-256 hex digest formatted as `AA:BB:...`)
  - `ownershipDocumented` attestation
- Keystore passwords (`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`) are injected exclusively through restricted build-worker environment variables (`env:ANDROID_KEYSTORE_PASSWORD`) and never logged, queued in BullMQ payloads, stored in PostgreSQL, or returned in `/api/v1/platform/mobile-apps/:id/signing`.

## Update Lineage Safety

`AndroidSigningKeyReference` enforces immutable identity continuity. In `apps/worker/src/index.ts`, any compiled APK whose certificate fingerprint mismatches the existing registered `certificateFingerprint` is rejected before artifact registration. Only administrators holding `platform.mobile_apps.manage_signing` may access or rotate signing references.
