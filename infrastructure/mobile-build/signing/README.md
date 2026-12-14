# Android Signing Key Governance (Isolated Build Worker Only)

## Rules

1. One dedicated PKCS12 signing identity per school application (`$MOBILE_SIGNING_ROOT/<applicationId>/release.keystore`).
2. Signing keystores live **outside** `/storage/app-artifacts/`, outside PostgreSQL, and never inside Git or Next.js web containers.
3. Keystore file mode is `0400` owned strictly by the dedicated build worker service account.
4. `AndroidSigningKeyReference` records ONLY non-secret metadata: `provider`, `encryptedSecretKeyRef` vault pointer, `certificateFingerprint` (SHA-256 hex pairs), and ownership attestation.
5. Only administrators holding `platform.mobile_apps.manage_signing` (with 2FA enabled) may provision or inspect signing key references.
6. Never overwrite or delete an active school keystore: losing the signing certificate breaks in-place Android APK upgrades for already-installed school devices.
