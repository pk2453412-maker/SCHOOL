# Android Direct-Distribution & Platform Requirements

## Distribution Model

- White-label school APKs are distributed directly to verified school users via their school's HTTPS website/portal (Phase 2) without publishing to Google Play Store.
- Every generated Android package uses a distinct reserved reverse-DNS package identifier under `com.arclivolabs.school.<slug>`.
- Signed release builds require:
  - Valid PKCS12 RSA signing certificate (`apksigner verify --verbose` must pass v2/v3 APK signature scheme).
  - Exact matching `package`, `versionCode`, and `versionName` verified by `aapt dump badging`.
  - School-locked `EXPO_PUBLIC_SCHOOL_ID` combined with server-enforced membership validation at authentication (`/api/v1/mobile/auth/login`).
  - HTTPS API transport (`apiBaseUrl` must begin with `https://` for release builds).

## Regulatory & Platform Notes

- Android 14+ & upcoming Android developer verification / unknown-apps installation disclosures apply to sideloaded APK installations: users see an OS confirmation prompt to permit installs from their browser source, followed by normal updates matching the persistent signing certificate.
- Before commercial rollout in any jurisdiction where Android sideloading publisher verification rules apply, verify official Android developer verification registration status cleanly. No platform security protections are bypassed.
